const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();

/**
 * 认证路由 - 用户注册/登录系统
 * 完全不影响现有功能，仅添加新的认证API
 */

/**
 * 用户注册
 * POST /api/auth/register
 */
router.post('/register', async (req, res) => {
    try {
        const { email, password, username } = req.body;

        // 验证输入
        if (!email || !password) {
            return res.status(400).json({
                code: 400,
                message: 'Email and password are required',
                error: {
                    errorCode: 2001,
                    details: 'Missing required fields'
                },
                timestamp: new Date().toISOString()
            });
        }

        // 验证邮箱格式
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({
                code: 400,
                message: 'Invalid email format',
                error: {
                    errorCode: 2002,
                    details: 'Please provide a valid email address'
                },
                timestamp: new Date().toISOString()
            });
        }

        // 验证密码长度
        if (password.length < 6) {
            return res.status(400).json({
                code: 400,
                message: 'Password too short',
                error: {
                    errorCode: 2003,
                    details: 'Password must be at least 6 characters long'
                },
                timestamp: new Date().toISOString()
            });
        }

        const db = req.app.get('db');

        // 检查邮箱是否已存在
        const existingUser = await db.get('SELECT * FROM users WHERE email = ?', [email]);
        if (existingUser) {
            return res.status(409).json({
                code: 409,
                message: 'Email already exists',
                error: {
                    errorCode: 2004,
                    details: 'An account with this email already exists'
                },
                timestamp: new Date().toISOString()
            });
        }

        // 加密密码
        const saltRounds = 12;
        const passwordHash = await bcrypt.hash(password, saltRounds);

        // 生成用户ID
        const userId = uuidv4();

        // 插入用户
        await db.run(
            'INSERT INTO users (user_id, email, username, password_hash, role) VALUES (?, ?, ?, ?, ?)',
            [userId, email, username || null, passwordHash, 'user']
        );

        // 生成JWT token
        const config = req.app.get('config');
        const token = jwt.sign(
            {
                userId: userId,
                email: email,
                role: 'user'
            },
            config.security.jwtSecret || 'default-secret-change-in-production',
            { expiresIn: '7d' }
        );

        res.status(201).json({
            code: 201,
            message: 'User registered successfully',
            data: {
                user: {
                    userId: userId,
                    email: email,
                    username: username,
                    role: 'user'
                },
                token: token
            },
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            code: 500,
            message: 'Registration failed',
            error: {
                errorCode: 2005,
                details: 'Internal server error during registration'
            },
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * 用户登录
 * POST /api/auth/login
 */
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // 验证输入
        if (!email || !password) {
            return res.status(400).json({
                code: 400,
                message: 'Email and password are required',
                error: {
                    errorCode: 2006,
                    details: 'Missing required fields'
                },
                timestamp: new Date().toISOString()
            });
        }

        const db = req.app.get('db');

        // 查找用户
        const user = await db.get('SELECT * FROM users WHERE email = ? AND is_active = 1', [email]);
        if (!user) {
            return res.status(401).json({
                code: 401,
                message: 'Invalid credentials',
                error: {
                    errorCode: 2007,
                    details: 'Email or password is incorrect'
                },
                timestamp: new Date().toISOString()
            });
        }

        // 验证密码
        const isValidPassword = await bcrypt.compare(password, user.password_hash);
        if (!isValidPassword) {
            return res.status(401).json({
                code: 401,
                message: 'Invalid credentials',
                error: {
                    errorCode: 2007,
                    details: 'Email or password is incorrect'
                },
                timestamp: new Date().toISOString()
            });
        }

        // 更新最后登录时间
        await db.run('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE user_id = ?', [user.user_id]);

        // 生成JWT token
        const config = req.app.get('config');
        const token = jwt.sign(
            {
                userId: user.user_id,
                email: user.email,
                role: user.role
            },
            config.security.jwtSecret || 'default-secret-change-in-production',
            { expiresIn: '7d' }
        );

        res.json({
            code: 200,
            message: 'Login successful',
            data: {
                user: {
                    userId: user.user_id,
                    email: user.email,
                    username: user.username,
                    role: user.role
                },
                token: token
            },
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            code: 500,
            message: 'Login failed',
            error: {
                errorCode: 2008,
                details: 'Internal server error during login'
            },
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * 获取用户资料
 * GET /api/auth/profile
 */
router.get('/profile', async (req, res) => {
    try {
        // 这个路由需要JWT认证中间件
        if (!req.user) {
            return res.status(401).json({
                code: 401,
                message: 'Authentication required',
                error: {
                    errorCode: 2009,
                    details: 'Valid JWT token required'
                },
                timestamp: new Date().toISOString()
            });
        }

        const db = req.app.get('db');
        const user = await db.get('SELECT user_id, email, username, role, created_at, last_login FROM users WHERE user_id = ?', [req.user.userId]);

        if (!user) {
            return res.status(404).json({
                code: 404,
                message: 'User not found',
                error: {
                    errorCode: 2010,
                    details: 'User profile not found'
                },
                timestamp: new Date().toISOString()
            });
        }

        res.json({
            code: 200,
            message: 'Profile retrieved successfully',
            data: {
                user: {
                    userId: user.user_id,
                    email: user.email,
                    username: user.username,
                    role: user.role,
                    createdAt: user.created_at,
                    lastLogin: user.last_login
                }
            },
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Profile error:', error);
        res.status(500).json({
            code: 500,
            message: 'Failed to retrieve profile',
            error: {
                errorCode: 2011,
                details: 'Internal server error'
            },
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * 验证token
 * GET /api/auth/verify
 */
router.get('/verify', (req, res) => {
    // 这个路由需要JWT认证中间件
    if (!req.user) {
        return res.status(401).json({
            code: 401,
            message: 'Invalid token',
            error: {
                errorCode: 2012,
                details: 'Token is invalid or expired'
            },
            timestamp: new Date().toISOString()
        });
    }

    res.json({
        code: 200,
        message: 'Token is valid',
        data: {
            user: {
                userId: req.user.userId,
                email: req.user.email,
                role: req.user.role
            }
        },
        timestamp: new Date().toISOString()
    });
});

module.exports = router;