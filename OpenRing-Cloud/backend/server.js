const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs-extra');
const jwt = require('jsonwebtoken');
const multer = require('multer');

// 导入配置和数据库
const config = require('./config');
const Database = require('./config/database');

// 导入路由
const devicesRouter = require('./routes/devices');
const filesRouter = require('./routes/files');
const visualizationRouter = require('./routes/visualization');
const authRouter = require('./routes/auth');

/**
 * OpenRing 云端同步后端API服务
 * 按照技术设计文档实现完整的后端功能
 */

// 验证配置
try {
    config.validateConfig();
    console.log('Configuration validated successfully');
} catch (error) {
    console.error('Configuration error:', error.message);
    process.exit(1);
}

// 创建Express应用
const app = express();

// 初始化数据库
const database = new Database();

// 中间件配置
app.use(helmet()); // 安全头部
app.use(cors({
    origin: config.security.corsOrigins,
    credentials: true
}));

// 日志中间件
if (config.server.env === 'development') {
    app.use(morgan('dev'));
} else {
    app.use(morgan('combined'));
}

// 解析请求体
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 设置应用变量
app.set('config', config);
app.set('db', database);

// API认证中间件（保持现有功能不变）
function authMiddleware(req, res, next) {
    if (!config.security.enableAuth) {
        return next();
    }

    const apiKey = req.headers['x-api-key'];
    if (!apiKey || apiKey !== config.security.apiSecret) {
        return res.status(401).json({
            code: 401,
            message: 'Unauthorized',
            error: {
                errorCode: 1001,
                details: 'Valid API key required'
            },
            timestamp: new Date().toISOString()
        });
    }

    next();
}

// JWT认证中间件（新增，不影响现有功能）
function jwtAuthMiddleware(req, res, next) {
    // 如果用户认证未启用，继续使用原有的authMiddleware行为
    if (!config.security.enableUserAuth) {
        return authMiddleware(req, res, next);
    }

    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
        // 向下兼容：如果没有JWT token，尝试使用API key
        if (!config.security.enableAuth) {
            req.user = null; // 匿名用户
            return next();
        }

        const apiKey = req.headers['x-api-key'];
        if (apiKey === config.security.apiSecret) {
            req.user = { userId: 'api-key-user', role: 'admin' }; // API key用户视为管理员
            return next();
        }

        return res.status(401).json({
            code: 401,
            message: 'Authentication required',
            error: {
                errorCode: 1001,
                details: 'JWT token or API key required'
            },
            timestamp: new Date().toISOString()
        });
    }

    try {
        const decoded = jwt.verify(token, config.security.jwtSecret);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({
            code: 401,
            message: 'Invalid token',
            error: {
                errorCode: 1002,
                details: 'Token expired or invalid'
            },
            timestamp: new Date().toISOString()
        });
    }
}

// 专门用于需要认证的auth路由的中间件
function jwtRequiredMiddleware(req, res, next) {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
        return res.status(401).json({
            code: 401,
            message: 'Authentication required',
            error: {
                errorCode: 1001,
                details: 'JWT token required'
            },
            timestamp: new Date().toISOString()
        });
    }

    try {
        const decoded = jwt.verify(token, config.security.jwtSecret);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({
            code: 401,
            message: 'Invalid token',
            error: {
                errorCode: 1002,
                details: 'Token expired or invalid'
            },
            timestamp: new Date().toISOString()
        });
    }
}

// 健康检查端点
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: require('./package.json').version,
        database: database.db ? 'connected' : 'disconnected',
        storage: 'available',
        uptime: process.uptime()
    });
});

// API根路径
app.get('/api', (req, res) => {
    res.json({
        code: 200,
        message: 'OpenRing Cloud Sync API',
        version: require('./package.json').version,
        endpoints: {
            health: '/health',
            devices: '/api/devices',
            files: '/api/files',
            visualization: '/api/visualization',
            auth: '/api/auth'
        },
        timestamp: new Date().toISOString()
    });
});

// API路由（保持现有功能，只是更换中间件）
app.use('/api/devices', jwtAuthMiddleware, devicesRouter);
app.use('/api/files', jwtAuthMiddleware, filesRouter);
app.use('/api/visualization', jwtAuthMiddleware, visualizationRouter);

// 认证路由（新增）
app.use('/api/auth', authRouter);

// 为需要认证的auth路由添加专用中间件
app.use('/api/auth/profile', jwtRequiredMiddleware);
app.use('/api/auth/verify', jwtRequiredMiddleware);

// 静态文件服务（用于前端）
const frontendPath = path.join(__dirname, '../frontend');
if (fs.existsSync(frontendPath)) {
    app.use(express.static(frontendPath));

    // SPA路由处理
    app.get('*', (req, res, next) => {
        // 如果是API请求，继续到错误处理
        if (req.path.startsWith('/api/')) {
            return next();
        }

        // 其他请求返回index.html
        const indexPath = path.join(frontendPath, 'index.html');
        if (fs.existsSync(indexPath)) {
            res.sendFile(indexPath);
        } else {
            next();
        }
    });
}

// 404错误处理
app.use('/api/*', (req, res) => {
    res.status(404).json({
        code: 404,
        message: 'API endpoint not found',
        error: {
            errorCode: 1002,
            details: `Endpoint ${req.method} ${req.path} does not exist`
        },
        timestamp: new Date().toISOString()
    });
});

// 全局错误处理中间件
app.use((error, req, res, next) => {
    console.error('Unhandled error:', error);

    // Multer错误处理
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({
                code: 413,
                message: 'File too large',
                error: {
                    errorCode: 1004,
                    details: 'File size exceeds the maximum limit'
                },
                timestamp: new Date().toISOString()
            });
        }
    }

    // 通用错误响应
    res.status(500).json({
        code: 500,
        message: 'Internal server error',
        error: {
            errorCode: 1005,
            details: config.server.env === 'development' ? error.message : 'An unexpected error occurred'
        },
        timestamp: new Date().toISOString()
    });
});

// 创建必要的目录
async function createDirectories() {
    try {
        await fs.ensureDir(config.upload.path);
        await fs.ensureDir(config.upload.tempPath);
        await fs.ensureDir(path.dirname(config.database.path));

        if (config.logging.enableFileLog) {
            await fs.ensureDir(config.logging.logPath);
        }

        console.log('Required directories created/verified');
    } catch (error) {
        console.error('Error creating directories:', error);
        process.exit(1);
    }
}

// 优雅关闭处理
function gracefulShutdown(signal) {
    console.log(`\nReceived ${signal}. Starting graceful shutdown...`);

    // 关闭数据库连接
    if (database) {
        database.close();
    }

    // 退出进程
    process.exit(0);
}

// 注册信号处理
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// 启动服务器
async function startServer() {
    try {
        // 创建必要目录
        await createDirectories();

        // 启动服务器
        const server = app.listen(config.server.port, config.server.host, () => {
            console.log('='.repeat(50));
            console.log('🚀 OpenRing Cloud Sync API Server Started');
            console.log('='.repeat(50));
            console.log(`📍 URL: http://${config.server.host}:${config.server.port}`);
            console.log(`📍 API: http://${config.server.host}:${config.server.port}/api`);
            console.log(`📍 Health: http://${config.server.host}:${config.server.port}/health`);
            console.log(`🔒 Auth: ${config.security.enableUserAuth ? 'Enabled' : 'Disabled'}`);
            console.log(`💾 Database: ${config.database.path}`);
            console.log(`📁 Upload Path: ${config.upload.path}`);
            console.log(`🌍 Environment: ${config.server.env}`);
            console.log('='.repeat(50));
        });

        // 处理服务器错误
        server.on('error', (error) => {
            if (error.code === 'EADDRINUSE') {
                console.error(`❌ Port ${config.server.port} is already in use`);
            } else {
                console.error('❌ Server error:', error);
            }
            process.exit(1);
        });

    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

// 启动应用
startServer();

module.exports = app;