const express = require('express');
const moment = require('moment');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();

/**
 * 设备管理路由
 * 按照技术设计文档实现设备注册和管理功能
 */

/**
 * POST /api/devices/register
 * 注册设备
 */
router.post('/register', async (req, res) => {
    try {
        const { deviceId, deviceName, userId } = req.body;

        // 验证必要参数
        if (!deviceId) {
            return res.status(400).json({
                code: 400,
                message: 'Device ID is required',
                error: {
                    errorCode: 1001,
                    details: 'deviceId field is missing'
                },
                timestamp: new Date().toISOString()
            });
        }

        const db = req.app.get('db');

        // 获取当前用户ID（如果已登录）
        const currentUserId = req.user?.userId || null;

        // 检查设备是否已存在
        const existingDevice = await db.get(
            'SELECT * FROM devices WHERE device_id = ?',
            [deviceId]
        );

        if (existingDevice) {
            // 更新最后看到时间和设备名称（不更新所有者，允许设备被多用户共享）
            await db.run(
                'UPDATE devices SET last_seen = CURRENT_TIMESTAMP, device_name = ? WHERE device_id = ?',
                [deviceName || existingDevice.device_name, deviceId]
            );

            return res.json({
                code: 200,
                message: 'Device already registered, updated last seen time',
                data: {
                    deviceId: existingDevice.device_id,
                    deviceName: deviceName || existingDevice.device_name,
                    userId: userId || existingDevice.user_id,
                    registered: true
                },
                timestamp: new Date().toISOString()
            });
        }

        // 注册新设备（设置所有者为当前登录用户）
        const result = await db.run(
            `INSERT INTO devices (device_id, device_name, user_id, owner_user_id, last_seen)
             VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
            [deviceId, deviceName || `Ring Device ${deviceId.slice(-6)}`, userId || null, currentUserId]
        );

        res.status(201).json({
            code: 201,
            message: 'Device registered successfully',
            data: {
                deviceId,
                deviceName: deviceName || `Ring Device ${deviceId.slice(-6)}`,
                userId: userId || null,
                registered: true
            },
            timestamp: new Date().toISOString()
        });

        console.log(`Device registered: ${deviceId}`);

    } catch (error) {
        console.error('Device registration error:', error);
        res.status(500).json({
            code: 500,
            message: 'Internal server error',
            error: {
                errorCode: 1005,
                details: 'Database error during device registration'
            },
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * GET /api/devices
 * 获取设备列表（支持用户过滤，向下兼容）
 */
router.get('/', async (req, res) => {
    try {
        const { limit = 50, offset = 0, userId } = req.query;
        const db = req.app.get('db');

        let sql = `
            SELECT
                d.*,
                COUNT(f.id) as file_count,
                COALESCE(SUM(f.file_size), 0) as total_file_size
            FROM devices d
            LEFT JOIN files f ON d.device_id = f.device_id
        `;
        let params = [];

        // 用户权限过滤（新增，保持向下兼容）
        if (req.user) {
            if (req.user.role === 'admin') {
                // 管理员可以看到所有设备
            } else {
                // 普通用户只能看到有自己文件的设备
                sql += ' WHERE EXISTS (SELECT 1 FROM files f2 WHERE f2.device_id = d.device_id AND f2.owner_user_id = ?)';
                params.push(req.user.userId);
            }
        } else if (userId) {
            // 向下兼容：支持原有的userId查询参数
            sql += ' WHERE d.user_id = ?';
            params.push(userId);
        }
        // 如果没有用户登录且没有userId参数，显示所有设备（向下兼容）

        sql += `
            GROUP BY d.id
            ORDER BY d.last_seen DESC
            LIMIT ? OFFSET ?
        `;
        params.push(parseInt(limit), parseInt(offset));

        const devices = await db.query(sql, params);

        // 格式化响应数据
        const formattedDevices = devices.map(device => ({
            deviceId: device.device_id,
            deviceName: device.device_name,
            userId: device.user_id,
            lastSeen: device.last_seen,
            totalFiles: device.file_count,
            totalSize: formatFileSize(device.total_file_size),
            createdAt: device.created_at
        }));

        res.json({
            code: 200,
            message: 'success',
            data: formattedDevices,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Get devices error:', error);
        res.status(500).json({
            code: 500,
            message: 'Internal server error',
            error: {
                errorCode: 1005,
                details: 'Database error during device retrieval'
            },
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * GET /api/devices/:deviceId
 * 获取特定设备信息
 */
router.get('/:deviceId', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const db = req.app.get('db');

        const device = await db.get(
            `SELECT
                d.*,
                COUNT(f.id) as file_count,
                COALESCE(SUM(f.file_size), 0) as total_file_size
             FROM devices d
             LEFT JOIN files f ON d.device_id = f.device_id
             WHERE d.device_id = ?
             GROUP BY d.id`,
            [deviceId]
        );

        if (!device) {
            return res.status(404).json({
                code: 404,
                message: 'Device not found',
                error: {
                    errorCode: 1002,
                    details: `Device with ID ${deviceId} does not exist`
                },
                timestamp: new Date().toISOString()
            });
        }

        res.json({
            code: 200,
            message: 'success',
            data: {
                deviceId: device.device_id,
                deviceName: device.device_name,
                userId: device.user_id,
                lastSeen: device.last_seen,
                totalFiles: device.file_count,
                totalSize: formatFileSize(device.total_file_size),
                createdAt: device.created_at
            },
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Get device error:', error);
        res.status(500).json({
            code: 500,
            message: 'Internal server error',
            error: {
                errorCode: 1005,
                details: 'Database error during device retrieval'
            },
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * PUT /api/devices/:deviceId
 * 更新设备信息
 */
router.put('/:deviceId', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const { deviceName, userId } = req.body;
        const db = req.app.get('db');

        // 检查设备是否存在
        const existingDevice = await db.get(
            'SELECT * FROM devices WHERE device_id = ?',
            [deviceId]
        );

        if (!existingDevice) {
            return res.status(404).json({
                code: 404,
                message: 'Device not found',
                error: {
                    errorCode: 1002,
                    details: `Device with ID ${deviceId} does not exist`
                },
                timestamp: new Date().toISOString()
            });
        }

        // 更新设备信息
        await db.run(
            'UPDATE devices SET device_name = ?, user_id = ?, last_seen = CURRENT_TIMESTAMP WHERE device_id = ?',
            [deviceName || existingDevice.device_name, userId || existingDevice.user_id, deviceId]
        );

        res.json({
            code: 200,
            message: 'Device updated successfully',
            data: {
                deviceId,
                deviceName: deviceName || existingDevice.device_name,
                userId: userId || existingDevice.user_id
            },
            timestamp: new Date().toISOString()
        });

        console.log(`Device updated: ${deviceId}`);

    } catch (error) {
        console.error('Update device error:', error);
        res.status(500).json({
            code: 500,
            message: 'Internal server error',
            error: {
                errorCode: 1005,
                details: 'Database error during device update'
            },
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * 格式化文件大小
 */
function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

module.exports = router;