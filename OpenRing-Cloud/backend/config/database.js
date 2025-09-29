const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs-extra');

/**
 * 数据库配置和初始化
 * 按照技术设计文档创建SQLite数据库
 */
class Database {
    constructor() {
        this.dbPath = process.env.DATABASE_PATH || path.join(__dirname, '../data/openring.db');
        this.db = null;
        this.init();
    }

    async init() {
        try {
            // 确保数据目录存在
            const dataDir = path.dirname(this.dbPath);
            await fs.ensureDir(dataDir);

            // 初始化数据库连接
            this.db = new sqlite3.Database(this.dbPath, (err) => {
                if (err) {
                    console.error('Database connection failed:', err.message);
                } else {
                    console.log('Connected to SQLite database:', this.dbPath);
                    this.createTables();
                }
            });
        } catch (error) {
            console.error('Database initialization failed:', error);
        }
    }

    /**
     * 创建数据库表
     * 按照技术设计文档的表结构
     */
    createTables() {
        const tables = [
            // 设备表
            `CREATE TABLE IF NOT EXISTS devices (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                device_id VARCHAR(50) UNIQUE NOT NULL,
                device_name VARCHAR(100),
                user_id VARCHAR(50),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                last_seen DATETIME,
                total_files INTEGER DEFAULT 0,
                total_size BIGINT DEFAULT 0
            )`,

            // 文件表
            `CREATE TABLE IF NOT EXISTS files (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                file_id VARCHAR(36) UNIQUE NOT NULL,
                device_id VARCHAR(50) NOT NULL,
                file_name VARCHAR(255) NOT NULL,
                file_path VARCHAR(500) NOT NULL,
                file_size BIGINT NOT NULL,
                data_type INTEGER,
                data_type_desc VARCHAR(100),
                user_id VARCHAR(50),
                user_name VARCHAR(100),
                user_description TEXT,
                record_time DATETIME,
                upload_time DATETIME DEFAULT CURRENT_TIMESTAMP,
                parsed BOOLEAN DEFAULT FALSE,
                FOREIGN KEY (device_id) REFERENCES devices(device_id)
            )`,

            // 解析数据表（用于可视化）
            `CREATE TABLE IF NOT EXISTS parsed_data (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                file_id VARCHAR(36) NOT NULL,
                sequence_num INTEGER NOT NULL,
                timestamp DATETIME,
                green INTEGER,
                red INTEGER,
                ir INTEGER,
                acc_x INTEGER,
                acc_y INTEGER,
                acc_z INTEGER,
                gyro_x INTEGER,
                gyro_y INTEGER,
                gyro_z INTEGER,
                temp_0 INTEGER,
                temp_1 INTEGER,
                temp_2 INTEGER,
                FOREIGN KEY (file_id) REFERENCES files(file_id)
            )`,

            // 用户表（新增）
            `CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id VARCHAR(36) UNIQUE NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                username VARCHAR(50),
                password_hash VARCHAR(255) NOT NULL,
                role VARCHAR(20) DEFAULT 'user',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                last_login DATETIME,
                is_active BOOLEAN DEFAULT TRUE
            )`
        ];

        tables.forEach((sql, index) => {
            this.db.run(sql, (err) => {
                if (err) {
                    console.error(`Error creating table ${index + 1}:`, err.message);
                } else {
                    console.log(`Table ${index + 1} created or already exists`);
                }
            });
        });

        // 创建索引
        this.createIndexes();

        // 安全地添加新字段（如果不存在的话）
        this.addMissingColumns();
    }

    /**
     * 创建数据库索引
     */
    createIndexes() {
        const indexes = [
            'CREATE INDEX IF NOT EXISTS idx_devices_device_id ON devices(device_id)',
            'CREATE INDEX IF NOT EXISTS idx_files_device_id ON files(device_id)',
            'CREATE INDEX IF NOT EXISTS idx_files_file_id ON files(file_id)',
            'CREATE INDEX IF NOT EXISTS idx_files_upload_time ON files(upload_time)',
            'CREATE INDEX IF NOT EXISTS idx_parsed_data_file_id ON parsed_data(file_id)',
            'CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)',
            'CREATE INDEX IF NOT EXISTS idx_users_user_id ON users(user_id)'
        ];

        indexes.forEach((sql) => {
            this.db.run(sql, (err) => {
                if (err) {
                    console.error('Error creating index:', err.message);
                }
            });
        });
    }

    /**
     * 安全地添加缺失的列（向下兼容）
     */
    addMissingColumns() {
        // 为设备表添加所有者用户ID字段（如果不存在）
        this.db.run(`ALTER TABLE devices ADD COLUMN owner_user_id VARCHAR(36)`, (err) => {
            if (err && !err.message.includes('duplicate column name')) {
                console.error('Error adding owner_user_id column:', err.message);
            }
        });

        // 为文件表添加所有者用户ID字段（如果不存在）
        this.db.run(`ALTER TABLE files ADD COLUMN owner_user_id VARCHAR(36)`, (err) => {
            if (err && !err.message.includes('duplicate column name')) {
                console.error('Error adding owner_user_id column to files:', err.message);
            }
        });
    }

    /**
     * 获取数据库连接
     */
    getConnection() {
        return this.db;
    }

    /**
     * 关闭数据库连接
     */
    close() {
        if (this.db) {
            this.db.close((err) => {
                if (err) {
                    console.error('Error closing database:', err.message);
                } else {
                    console.log('Database connection closed');
                }
            });
        }
    }

    /**
     * 执行SQL查询
     */
    query(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
    }

    /**
     * 执行SQL插入/更新/删除
     */
    run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({
                        id: this.lastID,
                        changes: this.changes
                    });
                }
            });
        });
    }

    /**
     * 获取单条记录
     */
    get(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, row) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(row);
                }
            });
        });
    }
}

module.exports = Database;