const express = require('express');
const fs = require('fs-extra');
const path = require('path');
const router = express.Router();

/**
 * 数据可视化路由
 * 实现数据文件解析和波形数据提取功能
 */

/**
 * GET /api/visualization/parse/:fileId
 * 解析数据文件并返回可视化数据
 */
router.get('/parse/:fileId', async (req, res) => {
    try {
        const { fileId } = req.params;
        const { startOffset = 0, length = 1000 } = req.query;
        const db = req.app.get('db');

        // 获取文件信息（包含权限检查）
        let fileQuery = 'SELECT * FROM files WHERE file_id = ?';
        let fileParams = [fileId];

        // 用户权限过滤
        if (req.user && req.user.role !== 'admin') {
            fileQuery += ' AND owner_user_id = ?';
            fileParams.push(req.user.userId);
        }

        const file = await db.get(fileQuery, fileParams);

        if (!file) {
            return res.status(404).json({
                code: 404,
                message: 'File not found or access denied',
                error: {
                    errorCode: 1002,
                    details: `File with ID ${fileId} does not exist or you don't have permission to access it`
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

        // 解析数据文件
        const parsedData = await parseDataFile(file.file_path, file.data_type, parseInt(startOffset), parseInt(length));

        res.json({
            code: 200,
            message: 'success',
            data: {
                fileInfo: {
                    fileId: file.file_id,
                    fileName: file.file_name,
                    dataType: file.data_type,
                    dataTypeDesc: file.data_type_desc,
                    fileSize: file.file_size
                },
                visualization: parsedData
            },
            timestamp: new Date().toISOString()
        });

        console.log(`Data file parsed: ${file.file_name}`);

    } catch (error) {
        console.error('Data parsing error:', error);
        res.status(500).json({
            code: 500,
            message: 'Data parsing failed',
            error: {
                errorCode: 1004,
                details: error.message
            },
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * 解析数据文件
 * 解析OpenRing应用生成的文本格式数据文件，提取十六进制数据包并转换为多通道波形数据
 */
async function parseDataFile(filePath, dataType, startOffset, length) {
    try {
        console.log(`Reading file: ${filePath}`);
        const fileContent = await fs.readFile(filePath, 'utf8');
        console.log(`File size: ${fileContent.length} characters`);
        console.log(`First 200 characters: "${fileContent.substring(0, 200)}"`);

        // 根据数据类型确定解析方式
        if (dataType === 99) {
            // 在线数据格式 (MainSession_*.txt)
            return parseOnlineDataFile(fileContent, startOffset, length);
        } else {
            // 离线数据格式 (.bin文件，包含十六进制数据)
            return parseOfflineDataFile(fileContent, dataType, startOffset, length);
        }

    } catch (error) {
        console.error('Error parsing data file:', error);
        throw new Error(`Failed to parse data file: ${error.message}`);
    }
}

/**
 * 解析在线数据文件 (MainSession_*.txt)
 */
function parseOnlineDataFile(fileContent, startOffset, length) {
    const lines = fileContent.split('\n');
    const dataPoints = [];

    console.log(`Parsing online file with ${lines.length} lines`);

    // 查找包含[NH] Realtime data point的行
    const dataLines = lines.filter(line => line.includes('[NH] Realtime data point'));
    console.log(`Found ${dataLines.length} data lines`);

    if (dataLines.length > 0) {
        console.log('Sample data line:', dataLines[0]);
    }

    // 提取实时数据点
    let lineIndex = 0;
    for (const line of lines) {
        lineIndex++;
        // 只检查前10行来调试格式问题
        if (lineIndex <= 10 && line.includes('Realtime data point')) {
            console.log(`Line ${lineIndex}: "${line}"`);
        }

        const dataMatch = line.match(/\[NH\] Realtime data point: Green=(\d+), Red=(\d+), IR=(\d+), AccX=(-?\d+), AccY=(-?\d+), AccZ=(-?\d+), GyroX=(-?\d+), GyroY=(-?\d+), GyroZ=(-?\d+), Temp0=(\d+), Temp1=(\d+), Temp2=(\d+)/);
        if (dataMatch) {
            dataPoints.push({
                green: parseInt(dataMatch[1]),
                red: parseInt(dataMatch[2]),
                ir: parseInt(dataMatch[3]),
                accX: parseInt(dataMatch[4]),
                accY: parseInt(dataMatch[5]),
                accZ: parseInt(dataMatch[6]),
                gyroX: parseInt(dataMatch[7]),
                gyroY: parseInt(dataMatch[8]),
                gyroZ: parseInt(dataMatch[9]),
                temp0: parseInt(dataMatch[10]),
                temp1: parseInt(dataMatch[11]),
                temp2: parseInt(dataMatch[12])
            });
            // 找到第一个匹配时也打印出来
            if (dataPoints.length === 1) {
                console.log('First successful match:', line);
            }
        }
    }

    if (dataPoints.length === 0) {
        throw new Error('No valid online data points found in file');
    }

    // 验证偏移量和长度
    const totalSamples = dataPoints.length;
    const actualStartOffset = Math.max(0, Math.min(startOffset, totalSamples - 1));
    const actualLength = Math.min(length, totalSamples - actualStartOffset);

    // 配置在线数据的通道
    const onlineChannels = [
        { name: 'PPG Green', color: '#4CAF50', unit: 'ADC' },
        { name: 'PPG Red', color: '#F44336', unit: 'ADC' },
        { name: 'PPG IR', color: '#9C27B0', unit: 'ADC' },
        { name: 'Accel X', color: '#2196F3', unit: 'LSB' },
        { name: 'Accel Y', color: '#FF9800', unit: 'LSB' },
        { name: 'Accel Z', color: '#00BCD4', unit: 'LSB' },
        { name: 'Gyro X', color: '#FF6B6B', unit: '°/s' },
        { name: 'Gyro Y', color: '#4ECDC4', unit: '°/s' },
        { name: 'Gyro Z', color: '#45B7D1', unit: '°/s' },
        { name: 'Temp 0', color: '#795548', unit: 'ADC' },
        { name: 'Temp 1', color: '#607D8B', unit: 'ADC' },
        { name: 'Temp 2', color: '#8BC34A', unit: 'ADC' }
    ];

    const result = {
        totalSamples,
        actualStartOffset,
        actualLength,
        channels: onlineChannels.map(channel => ({
            name: channel.name,
            color: channel.color,
            unit: channel.unit,
            data: []
        })),
        metadata: {
            sampleRate: 25, // 假设25Hz采样率
            duration: totalSamples / 25,
            dataType: 99,
            fileType: 'online'
        }
    };

    // 填充通道数据
    for (let i = 0; i < actualLength; i++) {
        const dataIndex = actualStartOffset + i;
        const dataPoint = dataPoints[dataIndex];
        const timestamp = dataIndex / 25;

        result.channels[0].data.push({ timestamp, value: dataPoint.green });
        result.channels[1].data.push({ timestamp, value: dataPoint.red });
        result.channels[2].data.push({ timestamp, value: dataPoint.ir });
        result.channels[3].data.push({ timestamp, value: dataPoint.accX });
        result.channels[4].data.push({ timestamp, value: dataPoint.accY });
        result.channels[5].data.push({ timestamp, value: dataPoint.accZ });
        result.channels[6].data.push({ timestamp, value: dataPoint.gyroX });
        result.channels[7].data.push({ timestamp, value: dataPoint.gyroY });
        result.channels[8].data.push({ timestamp, value: dataPoint.gyroZ });
        result.channels[9].data.push({ timestamp, value: dataPoint.temp0 });
        result.channels[10].data.push({ timestamp, value: dataPoint.temp1 });
        result.channels[11].data.push({ timestamp, value: dataPoint.temp2 });
    }

    return result;
}

/**
 * 解析离线数据文件 (.bin文件，包含十六进制数据)
 */
function parseOfflineDataFile(fileContent, dataType, startOffset, length) {
    const lines = fileContent.split('\n');
    const dataPackets = [];

    // 提取十六进制数据包
    for (const line of lines) {
        const hexMatch = line.match(/# Raw data: ([0-9a-fA-F\s]+)/);
        if (hexMatch) {
            const hexString = hexMatch[1].replace(/\s+/g, '');
            if (hexString.length > 0 && hexString.length % 2 === 0) {
                dataPackets.push(hexString);
            }
        }
    }

    if (dataPackets.length === 0) {
        throw new Error('No valid data packets found in file');
    }

    // 将十六进制字符串转换为二进制数据
    let allData = Buffer.alloc(0);
    for (const hexString of dataPackets) {
        const packetBuffer = Buffer.from(hexString, 'hex');
        allData = Buffer.concat([allData, packetBuffer]);
    }

    const channels = getChannelConfig(dataType);
    const bytesPerSample = channels.length * 2;
    const totalSamples = Math.floor(allData.length / bytesPerSample);

    if (totalSamples === 0) {
        throw new Error('No valid samples found in data');
    }

    // 验证偏移量和长度
    const actualStartOffset = Math.max(0, Math.min(startOffset, totalSamples - 1));
    const actualLength = Math.min(length, totalSamples - actualStartOffset);

    const result = {
        totalSamples,
        actualStartOffset,
        actualLength,
        channels: channels.map(channel => ({
            name: channel.name,
            color: channel.color,
            unit: channel.unit,
            data: []
        })),
        metadata: {
            sampleRate: getSampleRate(dataType),
            duration: totalSamples / getSampleRate(dataType),
            dataType: dataType,
            bytesPerSample: bytesPerSample,
            packetsFound: dataPackets.length,
            fileType: 'offline'
        }
    };

    // 解析数据点
    for (let i = 0; i < actualLength; i++) {
        const sampleIndex = actualStartOffset + i;
        const byteOffset = sampleIndex * bytesPerSample;

        for (let channelIndex = 0; channelIndex < channels.length; channelIndex++) {
            const valueOffset = byteOffset + (channelIndex * 2);

            if (valueOffset + 1 < allData.length) {
                const value = allData.readInt16LE(valueOffset);
                result.channels[channelIndex].data.push({
                    timestamp: sampleIndex / getSampleRate(dataType),
                    value: value
                });
            }
        }
    }

    return result;
}

/**
 * 获取数据类型的通道配置
 * 基于OpenRing项目的颜色方案和通道定义
 */
function getChannelConfig(dataType) {
    const configs = {
        1: [ // 3-Axis Data
            { name: 'Accel X', color: '#2196F3', unit: 'g' },
            { name: 'Accel Y', color: '#9C27B0', unit: 'g' },
            { name: 'Accel Z', color: '#00BCD4', unit: 'g' }
        ],
        2: [ // 6-Axis Data
            { name: 'Accel X', color: '#2196F3', unit: 'g' },
            { name: 'Accel Y', color: '#9C27B0', unit: 'g' },
            { name: 'Accel Z', color: '#00BCD4', unit: 'g' },
            { name: 'Gyro X', color: '#FF6B6B', unit: '°/s' },
            { name: 'Gyro Y', color: '#4ECDC4', unit: '°/s' },
            { name: 'Gyro Z', color: '#45B7D1', unit: '°/s' }
        ],
        3: [ // PPG IR+Red+3-Axis (SpO2)
            { name: 'PPG IR', color: '#FF9800', unit: 'ADC' },
            { name: 'PPG Red', color: '#F44336', unit: 'ADC' },
            { name: 'Accel X', color: '#2196F3', unit: 'g' },
            { name: 'Accel Y', color: '#9C27B0', unit: 'g' },
            { name: 'Accel Z', color: '#00BCD4', unit: 'g' }
        ],
        4: [ // PPG Green+IR+3-Axis (HR)
            { name: 'PPG Green', color: '#4CAF50', unit: 'ADC' },
            { name: 'PPG IR', color: '#FF9800', unit: 'ADC' },
            { name: 'Accel X', color: '#2196F3', unit: 'g' },
            { name: 'Accel Y', color: '#9C27B0', unit: 'g' },
            { name: 'Accel Z', color: '#00BCD4', unit: 'g' }
        ],
        5: [ // PPG IR+Red+Green+3-Axis
            { name: 'PPG IR', color: '#FF9800', unit: 'ADC' },
            { name: 'PPG Red', color: '#F44336', unit: 'ADC' },
            { name: 'PPG Green', color: '#4CAF50', unit: 'ADC' },
            { name: 'Accel X', color: '#2196F3', unit: 'g' },
            { name: 'Accel Y', color: '#9C27B0', unit: 'g' },
            { name: 'Accel Z', color: '#00BCD4', unit: 'g' }
        ],
        6: [ // PPG Green+3-Axis+Temp
            { name: 'PPG Green', color: '#4CAF50', unit: 'ADC' },
            { name: 'Accel X', color: '#2196F3', unit: 'g' },
            { name: 'Accel Y', color: '#9C27B0', unit: 'g' },
            { name: 'Accel Z', color: '#00BCD4', unit: 'g' },
            { name: 'Temp', color: '#FFA726', unit: '°C' }
        ],
        7: [ // IR+Red+Green+Temp+3-Axis
            { name: 'PPG IR', color: '#FF9800', unit: 'ADC' },
            { name: 'PPG Red', color: '#F44336', unit: 'ADC' },
            { name: 'PPG Green', color: '#4CAF50', unit: 'ADC' },
            { name: 'Temp', color: '#FFA726', unit: '°C' },
            { name: 'Accel X', color: '#2196F3', unit: 'g' },
            { name: 'Accel Y', color: '#9C27B0', unit: 'g' },
            { name: 'Accel Z', color: '#00BCD4', unit: 'g' }
        ],
        8: [ // IR+Red+Green+Temp+6-Axis
            { name: 'PPG IR', color: '#FF9800', unit: 'ADC' },
            { name: 'PPG Red', color: '#F44336', unit: 'ADC' },
            { name: 'PPG Green', color: '#4CAF50', unit: 'ADC' },
            { name: 'Temp 0', color: '#FFA726', unit: '°C' },
            { name: 'Temp 1', color: '#FF7043', unit: '°C' },
            { name: 'Temp 2', color: '#FF5722', unit: '°C' },
            { name: 'Accel X', color: '#2196F3', unit: 'g' },
            { name: 'Accel Y', color: '#9C27B0', unit: 'g' },
            { name: 'Accel Z', color: '#00BCD4', unit: 'g' },
            { name: 'Gyro X', color: '#FF6B6B', unit: '°/s' },
            { name: 'Gyro Y', color: '#4ECDC4', unit: '°/s' },
            { name: 'Gyro Z', color: '#45B7D1', unit: '°/s' }
        ]
    };

    return configs[dataType] || [
        { name: 'Unknown', color: '#757575', unit: 'raw' }
    ];
}

/**
 * 获取数据类型的采样率
 */
function getSampleRate(dataType) {
    // 根据OpenRing项目的实际采样率配置
    const sampleRates = {
        1: 100,  // 3-Axis: 100Hz
        2: 100,  // 6-Axis: 100Hz
        3: 25,   // PPG+3-Axis: 25Hz
        4: 25,   // PPG+3-Axis: 25Hz
        5: 25,   // PPG+3-Axis: 25Hz
        6: 25,   // PPG+3-Axis+Temp: 25Hz
        7: 25,   // PPG+Temp+3-Axis: 25Hz
        8: 25    // PPG+Temp+6-Axis: 25Hz
    };

    return sampleRates[dataType] || 25;
}

module.exports = router;