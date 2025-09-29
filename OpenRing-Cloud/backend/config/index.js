/**
 * 应用配置文件
 * 按照技术设计文档统一管理配置参数
 */
const path = require('path');

const config = {
    // 服务器配置
    server: {
        port: process.env.PORT || 3000,
        host: process.env.HOST || '0.0.0.0',
        env: process.env.NODE_ENV || 'development'
    },

    // 数据库配置
    database: {
        path: process.env.DATABASE_PATH || path.join(__dirname, '../data/openring.db')
    },

    // 文件上传配置
    upload: {
        path: process.env.UPLOAD_PATH || path.join(__dirname, '../uploads'),
        maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 100 * 1024 * 1024, // 100MB
        allowedTypes: ['.bin', '.txt', '.log', '.csv', ''], // 支持无扩展名的文件
        tempPath: process.env.TEMP_PATH || path.join(__dirname, '../temp')
    },

    // 安全配置
    security: {
        apiSecret: process.env.API_SECRET || 'your-secret-key-change-in-production',
        enableAuth: process.env.ENABLE_AUTH === 'true',
        corsOrigins: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : ['*'],
        // JWT配置（新增）
        jwtSecret: process.env.JWT_SECRET || 'default-jwt-secret-change-in-production',
        enableUserAuth: process.env.ENABLE_USER_AUTH === 'true' || false
    },

    // 日志配置
    logging: {
        level: process.env.LOG_LEVEL || 'info',
        enableFileLog: process.env.ENABLE_FILE_LOG === 'true',
        logPath: process.env.LOG_PATH || path.join(__dirname, '../logs')
    }
};

// 验证必要的配置
function validateConfig() {
    const required = [
        'server.port',
        'upload.path',
        'database.path'
    ];

    for (const key of required) {
        const value = key.split('.').reduce((obj, k) => obj && obj[k], config);
        if (!value) {
            throw new Error(`Missing required configuration: ${key}`);
        }
    }
}

// 获取配置项的便捷方法
function get(path, defaultValue = null) {
    return path.split('.').reduce((obj, key) => obj && obj[key], config) || defaultValue;
}

module.exports = {
    ...config,
    get,
    validateConfig
};