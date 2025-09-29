const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');
const moment = require('moment');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();

/**
 * 文件管理路由
 * 按照技术设计文档实现文件上传、下载和管理功能
 */

/**
 * 配置multer文件上传
 */
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        const config = req.app.get('config');
        const uploadPath = config.upload.path;
        await fs.ensureDir(uploadPath);
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        // 保持原文件名，同时添加时间戳避免冲突
        const timestamp = moment().format('YYYYMMDD_HHmmss');
        const ext = path.extname(file.originalname);
        const name = path.basename(file.originalname, ext);
        cb(null, `${name}_${timestamp}${ext}`);
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 100 * 1024 * 1024 // 100MB
    },
    fileFilter: (req, file, cb) => {
        const config = req.app.get('config');
        const allowedTypes = config.upload.allowedTypes;
        const ext = path.extname(file.originalname).toLowerCase();

        if (allowedTypes.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error(`File type ${ext} not allowed. Allowed types: ${allowedTypes.join(', ')}`));
        }
    }
});

/**
 * POST /api/files/upload
 * 上传数据文件
 */
router.post('/upload', upload.single('file'), async (req, res) => {
    try {
        const { deviceId, metadata, userName, userDescription } = req.body;
        const file = req.file;

        // 验证必要参数
        if (!file) {
            return res.status(400).json({
                code: 400,
                message: 'No file uploaded',
                error: {
                    errorCode: 1001,
                    details: 'File field is required'
                },
                timestamp: new Date().toISOString()
            });
        }

        console.log('Upload request received:', {
            hasFile: !!file,
            fileName: file?.originalname,
            fileSize: file?.size,
            deviceId: deviceId,
            deviceIdType: typeof deviceId,
            deviceIdLength: deviceId?.length,
            bodyKeys: Object.keys(req.body)
        });

        if (!deviceId || deviceId.trim() === '') {
            console.log('Device ID validation failed:', { deviceId, isEmpty: !deviceId, isEmptyString: deviceId === '' });
            return res.status(400).json({
                code: 400,
                message: 'Device ID is required',
                error: {
                    errorCode: 1001,
                    details: 'deviceId field is required'
                },
                timestamp: new Date().toISOString()
            });
        }

        const db = req.app.get('db');

        // 获取当前用户ID（如果已登录）
        const currentUserId = req.user?.userId || null;

        // 文件去重检查：基于文件名+设备ID+文件大小
        const existingFile = await db.get(
            'SELECT file_id, file_name FROM files WHERE file_name = ? AND device_id = ? AND file_size = ?',
            [file.originalname, deviceId, file.size]
        );

        if (existingFile) {
            // 文件已存在，返回完整的已存在文件信息，让客户端认为上传成功
            console.log(`Duplicate file detected: ${file.originalname} from device ${deviceId}, size ${file.size}. Using existing file_id: ${existingFile.file_id}`);

            // 删除刚上传的重复文件
            const fs = require('fs');
            fs.unlink(file.path, (err) => {
                if (err) console.error('Failed to delete duplicate file:', err);
            });

            // 获取完整的文件信息，返回和正常上传相同的格式
            const fullFileInfo = await db.get(
                'SELECT * FROM files WHERE file_id = ?',
                [existingFile.file_id]
            );

            return res.status(201).json({
                code: 201,
                message: 'File uploaded successfully',
                data: {
                    fileId: fullFileInfo.file_id,
                    fileName: fullFileInfo.file_name,
                    fileSize: fullFileInfo.file_size,
                    dataType: fullFileInfo.data_type,
                    dataTypeDesc: fullFileInfo.data_type_desc,
                    userId: fullFileInfo.user_id,
                    userName: fullFileInfo.user_name,
                    userDescription: fullFileInfo.user_description,
                    recordTime: fullFileInfo.record_time,
                    uploadTime: fullFileInfo.upload_time,
                    isDuplicate: true // 可选：标记这是重复文件，但不影响客户端处理
                },
                timestamp: new Date().toISOString()
            });
        }

        // 确保设备存在
        let device = await db.get('SELECT * FROM devices WHERE device_id = ?', [deviceId]);
        if (!device) {
            // 自动注册设备（设置所有者为当前登录用户）
            await db.run(
                'INSERT INTO devices (device_id, device_name, owner_user_id, last_seen) VALUES (?, ?, ?, CURRENT_TIMESTAMP)',
                [deviceId, `Ring Device ${deviceId.slice(-6)}`, currentUserId]
            );
            console.log(`Auto-registered device: ${deviceId}`);
        } else {
            // 更新设备最后看到时间和所有者（如果当前用户已登录且设备还没有所有者）
            await db.run(
                'UPDATE devices SET last_seen = CURRENT_TIMESTAMP, owner_user_id = COALESCE(owner_user_id, ?) WHERE device_id = ?',
                [currentUserId, deviceId]
            );
        }

        // 解析文件信息
        const fileInfo = parseFileName(file.originalname);
        const fileId = uuidv4();

        // 解析metadata
        let parsedMetadata = {};
        if (metadata) {
            try {
                parsedMetadata = JSON.parse(metadata);
            } catch (e) {
                console.warn('Invalid metadata JSON:', e.message);
            }
        }

        // 插入文件记录（添加所有者用户ID）
        await db.run(
            `INSERT INTO files (
                file_id, device_id, file_name, file_path, file_size,
                data_type, data_type_desc, user_id, user_name, user_description, record_time, owner_user_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                fileId,
                deviceId,
                file.originalname,
                file.path,
                file.size,
                fileInfo.dataType,
                getDataTypeDescription(fileInfo.dataType),
                fileInfo.userId,
                userName || '',
                userDescription || '',
                fileInfo.recordTime,
                currentUserId
            ]
        );

        // 更新设备统计
        await updateDeviceStats(db, deviceId);

        res.status(201).json({
            code: 201,
            message: 'File uploaded successfully',
            data: {
                fileId,
                fileName: file.originalname,
                fileSize: file.size,
                dataType: fileInfo.dataType,
                dataTypeDesc: getDataTypeDescription(fileInfo.dataType),
                userId: fileInfo.userId,
                userName: userName || '',
                userDescription: userDescription || '',
                recordTime: fileInfo.recordTime,
                uploadTime: new Date().toISOString()
            },
            timestamp: new Date().toISOString()
        });

        console.log(`File uploaded: ${file.originalname} for device ${deviceId}`);

    } catch (error) {
        console.error('File upload error:', error);

        // 清理已上传的文件
        if (req.file && req.file.path) {
            fs.unlink(req.file.path).catch(console.error);
        }

        res.status(500).json({
            code: 500,
            message: 'File upload failed',
            error: {
                errorCode: 1004,
                details: error.message
            },
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * GET /api/files
 * 获取文件列表（支持用户过滤，向下兼容）
 */
router.get('/', async (req, res) => {
    try {
        const { deviceId, limit = 20, offset = 0, dataType, startDate, endDate } = req.query;
        const db = req.app.get('db');

        let sql = `
            SELECT f.*, d.device_name
            FROM files f
            LEFT JOIN devices d ON f.device_id = d.device_id
            WHERE 1=1
        `;
        let params = [];

        // 用户权限过滤（新增，保持向下兼容）
        if (req.user) {
            if (req.user.role === 'admin') {
                // 管理员可以看到所有文件
            } else {
                // 普通用户只能看到自己的文件
                sql += ' AND f.owner_user_id = ?';
                params.push(req.user.userId);
            }
        }
        // 如果没有用户登录，显示所有文件（向下兼容）

        // 添加过滤条件
        if (deviceId) {
            sql += ' AND f.device_id = ?';
            params.push(deviceId);
        }

        if (dataType) {
            sql += ' AND f.data_type = ?';
            params.push(parseInt(dataType));
        }

        if (startDate) {
            sql += ' AND f.record_time >= ?';
            params.push(startDate);
        }

        if (endDate) {
            sql += ' AND f.record_time <= ?';
            params.push(endDate);
        }

        // 添加排序和分页
        sql += ' ORDER BY f.upload_time DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const files = await db.query(sql, params);

        // 获取总数（同样需要用户过滤）
        let countSql = 'SELECT COUNT(*) as total FROM files f WHERE 1=1';
        let countParams = [];

        // 用户权限过滤（与主查询保持一致）
        if (req.user) {
            if (req.user.role === 'admin') {
                // 管理员可以看到所有文件
            } else {
                // 普通用户只能看到自己的文件
                countSql += ' AND f.owner_user_id = ?';
                countParams.push(req.user.userId);
            }
        }

        if (deviceId) {
            countSql += ' AND f.device_id = ?';
            countParams.push(deviceId);
        }
        if (dataType) {
            countSql += ' AND f.data_type = ?';
            countParams.push(parseInt(dataType));
        }
        if (startDate) {
            countSql += ' AND f.record_time >= ?';
            countParams.push(startDate);
        }
        if (endDate) {
            countSql += ' AND f.record_time <= ?';
            countParams.push(endDate);
        }

        const countResult = await db.get(countSql, countParams);

        // 格式化文件列表
        const formattedFiles = files.map(file => ({
            fileId: file.file_id,
            fileName: file.file_name,
            fileSize: file.file_size,
            dataType: file.data_type,
            dataTypeDesc: file.data_type_desc,
            userId: file.user_id,
            userName: file.user_name || '',
            userDescription: file.user_description || '',
            deviceId: file.device_id,
            deviceName: file.device_name,
            recordTime: file.record_time,
            uploadTime: file.upload_time,
            downloadUrl: `/api/files/download/${file.file_id}`
        }));

        res.json({
            code: 200,
            message: 'success',
            data: {
                total: countResult.total,
                files: formattedFiles
            },
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Get files error:', error);
        res.status(500).json({
            code: 500,
            message: 'Internal server error',
            error: {
                errorCode: 1005,
                details: 'Database error during file retrieval'
            },
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * GET /api/files/download/:fileId
 * 下载文件
 */
router.get('/download/:fileId', async (req, res) => {
    try {
        const { fileId } = req.params;
        const db = req.app.get('db');

        const file = await db.get('SELECT * FROM files WHERE file_id = ?', [fileId]);

        if (!file) {
            return res.status(404).json({
                code: 404,
                message: 'File not found',
                error: {
                    errorCode: 1002,
                    details: `File with ID ${fileId} does not exist`
                },
                timestamp: new Date().toISOString()
            });
        }

        // 检查文件是否存在
        if (!await fs.pathExists(file.file_path)) {
            return res.status(404).json({
                code: 404,
                message: 'File not found on disk',
                error: {
                    errorCode: 1002,
                    details: 'Physical file does not exist'
                },
                timestamp: new Date().toISOString()
            });
        }

        // 设置下载响应头
        res.setHeader('Content-Disposition', `attachment; filename="${file.file_name}"`);
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Length', file.file_size);

        // 发送文件
        const fileStream = fs.createReadStream(file.file_path);
        fileStream.pipe(res);

        console.log(`File downloaded: ${file.file_name}`);

    } catch (error) {
        console.error('File download error:', error);
        res.status(500).json({
            code: 500,
            message: 'File download failed',
            error: {
                errorCode: 1004,
                details: error.message
            },
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * DELETE /api/files/:fileId
 * 删除文件
 */
router.delete('/:fileId', async (req, res) => {
    try {
        const { fileId } = req.params;
        const db = req.app.get('db');

        const file = await db.get('SELECT * FROM files WHERE file_id = ?', [fileId]);

        if (!file) {
            return res.status(404).json({
                code: 404,
                message: 'File not found',
                error: {
                    errorCode: 1002,
                    details: `File with ID ${fileId} does not exist`
                },
                timestamp: new Date().toISOString()
            });
        }

        // 删除物理文件
        if (await fs.pathExists(file.file_path)) {
            await fs.unlink(file.file_path);
        }

        // 删除数据库记录
        await db.run('DELETE FROM files WHERE file_id = ?', [fileId]);

        // 删除解析数据
        await db.run('DELETE FROM parsed_data WHERE file_id = ?', [fileId]);

        // 更新设备统计
        await updateDeviceStats(db, file.device_id);

        res.json({
            code: 200,
            message: 'File deleted successfully',
            timestamp: new Date().toISOString()
        });

        console.log(`File deleted: ${file.file_name}`);

    } catch (error) {
        console.error('File deletion error:', error);
        res.status(500).json({
            code: 500,
            message: 'File deletion failed',
            error: {
                errorCode: 1004,
                details: error.message
            },
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * 解析文件名获取信息
 * 支持两种格式:
 * 1. 离线数据: {MAC}_{年}_{月}_{日}_{时}_{分}_{秒}_{数据类型}.bin
 * 2. 在线数据: MainSession_{时间戳}.txt
 */
function parseFileName(fileName) {
    // 处理离线数据格式
    if (fileName.endsWith('.bin') && fileName.includes('_')) {
        const parts = fileName.replace('.bin', '').split('_');

        if (parts.length >= 8) {
            const deviceMAC = parts[0]; // MAC地址作为userId
            const year = parts[1];
            const month = parts[2];
            const day = parts[3];
            const hour = parts[4];
            const minute = parts[5];
            const second = parts[6];
            const dataType = parseInt(parts[7]) || 1;

            // 构建ISO时间格式
            const recordTime = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')} ${hour.padStart(2, '0')}:${minute.padStart(2, '0')}:${second.padStart(2, '0')}`;

            return {
                userId: deviceMAC,
                recordTime: recordTime,
                dataType: dataType,
                fileType: 'offline'
            };
        }
    }

    // 处理在线数据格式
    if (fileName.startsWith('MainSession_') && fileName.endsWith('.txt')) {
        const timestampStr = fileName.replace('MainSession_', '').replace('.txt', '');
        const timestamp = parseInt(timestampStr);

        let recordTime = null;
        if (!isNaN(timestamp)) {
            // Unix时间戳转换
            recordTime = new Date(timestamp).toISOString().replace('T', ' ').replace('Z', '');
        }

        return {
            userId: 'main_session',
            recordTime: recordTime || new Date().toISOString().replace('T', ' ').replace('Z', ''),
            dataType: 99, // 特殊类型标识在线日志
            fileType: 'online'
        };
    }

    // 默认处理
    return {
        userId: 'unknown',
        recordTime: new Date().toISOString().replace('T', ' ').replace('Z', ''),
        dataType: 1,
        fileType: 'unknown'
    };
}

/**
 * 获取数据类型描述
 */
function getDataTypeDescription(dataType) {
    switch (dataType) {
        case 1: return '3-Axis Data';
        case 2: return '6-Axis Data';
        case 3: return 'PPG IR+Red+3-Axis (SpO2)';
        case 4: return 'PPG Green+IR+3-Axis (HR)';
        case 5: return 'PPG IR+Red+Green+3-Axis';
        case 6: return 'PPG Green+3-Axis+Temp';
        case 7: return 'IR+Red+Green+Temp+3-Axis';
        case 8: return 'IR+Red+Green+Temp+6-Axis';
        case 99: return 'Online Session Data';
        default: return 'Unknown Data Type';
    }
}

/**
 * 更新设备统计信息
 */
async function updateDeviceStats(db, deviceId) {
    try {
        const stats = await db.get(
            'SELECT COUNT(*) as file_count, COALESCE(SUM(file_size), 0) as total_size FROM files WHERE device_id = ?',
            [deviceId]
        );

        await db.run(
            'UPDATE devices SET total_files = ?, total_size = ? WHERE device_id = ?',
            [stats.file_count, stats.total_size, deviceId]
        );
    } catch (error) {
        console.error('Error updating device stats:', error);
    }
}

module.exports = router;