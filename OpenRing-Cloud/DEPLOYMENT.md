# OpenRing Cloud Sync 部署文档

## 快速部署指南

> 💡 **新手部署指南**: 如果你是第一次部署，请先按照 [基础部署步骤](#基础部署步骤) 完成最简部署，应用就能正常运行了。然后再根据需要参考后续的可选配置部分。

## 基础部署步骤 (必要)

### 服务器要求

- **操作系统**：Ubuntu 20.04+ / CentOS 7+
- **配置**：2核2G内存以上
- **存储**：20GB以上
- **网络**：开放端口 3000（或自定义端口）

### 1. 服务器初始化

#### 1.1 连接服务器
```bash
ssh root@your-server-ip
```

#### 1.2 更新系统
```bash
# Ubuntu
apt update && apt upgrade -y

# CentOS
yum update -y
```

#### 1.3 安装基础工具
```bash
# Ubuntu
apt install -y curl wget git unzip

# CentOS
yum install -y curl wget git unzip
```

### 2. 安装运行环境

#### 2.1 安装 Node.js (推荐 18.x LTS)
```bash
# 使用 NodeSource 仓库
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
apt-get install -y nodejs

# 验证安装
node --version
npm --version
```

#### 2.2 安装 PM2 (进程管理器)
```bash
npm install -g pm2
```

### 3. 部署应用

#### 3.1 创建部署目录
```bash
mkdir -p /opt/openring-cloud
cd /opt/openring-cloud
```

#### 3.2 上传代码
**方法一：Git 克隆（推荐）**
```bash
git clone <your-repo-url> .
```

**方法二：直接上传**
```bash
# 在本地打包项目
tar -czf openring-cloud.tar.gz backend/ frontend/

# 上传到服务器
scp openring-cloud.tar.gz root@your-server-ip:/opt/openring-cloud/
tar -xzf openring-cloud.tar.gz
```

#### 3.3 安装依赖
```bash
cd /opt/openring-cloud/backend
npm install --production
```

### 4. 配置应用

#### 4.1 创建生产环境配置
```bash
cd /opt/openring-cloud/backend
cp config/index.js config/production.js
```

编辑生产配置：
```bash
nano config/production.js
```

```javascript
module.exports = {
    // 服务器配置
    server: {
        port: process.env.PORT || 3000,
        host: '0.0.0.0'
    },

    // 数据库配置
    database: {
        path: '/opt/openring-cloud/data/openring.db'
    },

    // 上传文件配置
    upload: {
        path: '/opt/openring-cloud/uploads',
        maxFileSize: '100MB'
    },

    // 日志配置
    logging: {
        level: 'info',
        file: '/opt/openring-cloud/logs/app.log'
    }
};
```

#### 4.2 生产环境安全配置 (重要)
```bash
cd /opt/openring-cloud/backend

# 生成安全的JWT密钥
JWT_SECRET=$(openssl rand -hex 64)
API_SECRET=$(openssl rand -hex 32)

# 创建环境变量文件
cat > .env << EOF
NODE_ENV=production
PORT=3000
ENABLE_USER_AUTH=true
JWT_SECRET=${JWT_SECRET}
API_SECRET=${API_SECRET}
ENABLE_AUTH=true
DATABASE_PATH=/opt/openring-cloud/data/openring.db
UPLOAD_PATH=/opt/openring-cloud/uploads
LOG_PATH=/opt/openring-cloud/logs
EOF

# 设置环境文件权限 (仅owner可读)
chmod 600 .env
```

#### 4.3 创建必要目录
```bash
mkdir -p /opt/openring-cloud/{data,uploads,logs}
```

#### 4.4 设置文件权限
```bash
chown -R www-data:www-data /opt/openring-cloud
chmod -R 755 /opt/openring-cloud
chmod 600 /opt/openring-cloud/backend/.env
```

---

## 可选配置

### 5. 配置 Nginx 反向代理 (可选，生产环境推荐)

#### 5.1 安装 Nginx
```bash
# Ubuntu
apt install -y nginx

# CentOS
yum install -y nginx
```

#### 5.2 配置 Nginx
```bash
nano /etc/nginx/sites-available/openring-cloud
```

```nginx
server {
    listen 80;
    server_name your-domain.com;  # 替换为你的域名或IP

    # 静态文件服务
    location / {
        root /opt/openring-cloud/frontend;
        try_files $uri $uri/ /index.html;

        # 启用 gzip 压缩
        gzip on;
        gzip_types text/css application/javascript application/json;
    }

    # API 代理
    location /api/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # 文件上传大小限制
        client_max_body_size 100M;
    }

    # 健康检查
    location /health {
        proxy_pass http://localhost:3000;
    }

    # 安全头
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
}
```

#### 5.3 启用配置
```bash
ln -s /etc/nginx/sites-available/openring-cloud /etc/nginx/sites-enabled/
nginx -t
systemctl reload nginx
```

### 6. 启动应用 (基础启动)

#### 6.1 创建 PM2 配置
```bash
cd /opt/openring-cloud/backend
nano ecosystem.config.js
```

```javascript
module.exports = {
    apps: [{
        name: 'openring-cloud',
        script: 'server.js',
        cwd: '/opt/openring-cloud/backend',
        instances: 'max',
        exec_mode: 'cluster',
        env: {
            NODE_ENV: 'production',
            PORT: 3000,
            ENABLE_USER_AUTH: 'true',
            JWT_SECRET: process.env.JWT_SECRET || require('crypto').randomBytes(64).toString('hex'),
            API_SECRET: process.env.API_SECRET || require('crypto').randomBytes(32).toString('hex'),
            ENABLE_AUTH: 'true',
            DATABASE_PATH: '/opt/openring-cloud/data/openring.db',
            UPLOAD_PATH: '/opt/openring-cloud/uploads',
            LOG_PATH: '/opt/openring-cloud/logs'
        },
        env_file: '.env', // 读取环境变量文件
        error_file: '/opt/openring-cloud/logs/err.log',
        out_file: '/opt/openring-cloud/logs/out.log',
        log_file: '/opt/openring-cloud/logs/combined.log',
        max_memory_restart: '1G',
        restart_delay: 4000,
        watch: false
    }]
};
```

#### 6.2 启动服务
```bash
cd /opt/openring-cloud/backend
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

---

## 生产环境优化 (可选)

### 7. 配置防火墙 (安全必要)

#### 7.1 Ubuntu (ufw)
```bash
ufw allow 22     # SSH
ufw allow 80     # HTTP
ufw allow 443    # HTTPS
ufw allow 3000   # Node.js (如果不使用 Nginx)
ufw enable
```

#### 7.2 阿里云安全组
在阿里云控制台开放端口：
- 22 (SSH)
- 80 (HTTP)
- 443 (HTTPS)
- 3000 (API，如果不使用 Nginx)

### 8. SSL 证书配置 (HTTPS，可选)

#### 8.1 安装 Certbot
```bash
# Ubuntu
apt install -y certbot python3-certbot-nginx

# 获取证书
certbot --nginx -d your-domain.com
```

#### 8.2 自动续期
```bash
crontab -e
# 添加以下行
0 12 * * * /usr/bin/certbot renew --quiet
```

---

## 维护和运维 (可选)

### 9. 监控和维护 (日常运维)

#### 9.1 查看应用状态
```bash
pm2 status
pm2 logs openring-cloud
```

#### 9.2 查看系统资源
```bash
htop
df -h
```

#### 9.3 重启服务
```bash
# 重启应用
pm2 restart openring-cloud

# 重启 Nginx
systemctl restart nginx
```

### 10. 数据备份策略 (可选，重要数据建议配置)

#### 10.1 数据库备份
```bash
#!/bin/bash
# /opt/scripts/backup.sh
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/opt/backups"
mkdir -p $BACKUP_DIR

# 备份数据库
cp /opt/openring-cloud/data/openring.db $BACKUP_DIR/openring_$DATE.db

# 备份上传文件
tar -czf $BACKUP_DIR/uploads_$DATE.tar.gz /opt/openring-cloud/uploads

# 备份环境配置文件 (包含密钥)
cp /opt/openring-cloud/backend/.env $BACKUP_DIR/env_$DATE.backup

# 清理 7 天前的备份
find $BACKUP_DIR -name "*.db" -mtime +7 -delete
find $BACKUP_DIR -name "*.tar.gz" -mtime +7 -delete
```

#### 10.2 定时备份
```bash
crontab -e
# 每天凌晨 2 点备份
0 2 * * * /opt/scripts/backup.sh
```

### 11. 性能优化 (可选，高负载时考虑)

#### 11.1 数据库优化
```bash
# 定期清理日志
echo "VACUUM;" | sqlite3 /opt/openring-cloud/data/openring.db
```

#### 11.2 文件清理
```bash
# 清理临时文件
find /opt/openring-cloud/uploads -name "*.tmp" -mtime +1 -delete
```

### 12. 故障排除

#### 12.1 常见问题

**端口被占用**
```bash
netstat -tlnp | grep :3000
kill -9 <PID>
```

**权限问题**
```bash
chown -R www-data:www-data /opt/openring-cloud
```

**磁盘空间不足**
```bash
df -h
du -sh /opt/openring-cloud/*
```

**用户认证问题**
```bash
# 检查环境变量是否设置
pm2 show openring-cloud
cat /opt/openring-cloud/backend/.env

# 检查JWT密钥是否配置
grep JWT_SECRET /opt/openring-cloud/backend/.env

# 重置用户认证（如果需要）
sqlite3 /opt/openring-cloud/data/openring.db "DELETE FROM users;"
```

**前端无法登录**
```bash
# 检查API连接
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.com","password":"123456"}'

# 检查登录页面是否可访问
curl -I http://localhost/login.html
```

**数据隔离问题**
```bash
# 检查用户数据
sqlite3 /opt/openring-cloud/data/openring.db "SELECT email, user_id FROM users;"
sqlite3 /opt/openring-cloud/data/openring.db "SELECT COUNT(*) as file_count, owner_user_id FROM files GROUP BY owner_user_id;"
```

#### 12.2 日志查看
```bash
# 应用日志
pm2 logs openring-cloud

# Nginx 日志
tail -f /var/log/nginx/error.log
tail -f /var/log/nginx/access.log

# 系统日志
journalctl -u nginx
journalctl -f
```

### 13. 更新部署

```bash
# 拉取最新代码
cd /opt/openring-cloud
git pull

# 更新依赖
cd backend
npm install --production

# 重启应用
pm2 restart openring-cloud

# 清除浏览器缓存
echo "记得清除浏览器缓存"
```

---

## 自动化部署 (可选)

## 快速部署脚本 (一键部署，可选)

创建一键部署脚本：

```bash
nano /tmp/deploy-openring.sh
```

```bash
#!/bin/bash
set -e

echo "🚀 开始部署 OpenRing Cloud Sync..."

# 更新系统
apt update && apt upgrade -y

# 安装基础环境
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
apt-get install -y nodejs nginx

# 安装 PM2
npm install -g pm2

# 创建目录
mkdir -p /opt/openring-cloud/{data,uploads,logs}

echo "🔐 配置用户认证..."
cd /opt/openring-cloud

# 生成安全密钥
JWT_SECRET=$(openssl rand -hex 64)
API_SECRET=$(openssl rand -hex 32)

# 创建示例环境文件
cat > backend/.env.example << EOF
NODE_ENV=production
PORT=3000
ENABLE_USER_AUTH=true
JWT_SECRET=${JWT_SECRET}
API_SECRET=${API_SECRET}
ENABLE_AUTH=true
DATABASE_PATH=/opt/openring-cloud/data/openring.db
UPLOAD_PATH=/opt/openring-cloud/uploads
LOG_PATH=/opt/openring-cloud/logs
EOF

echo "✅ 环境准备完成，请手动上传代码并配置应用"
echo "🔐 安全密钥已生成，请将 .env.example 重命名为 .env"
echo "📖 详细步骤请参考 DEPLOYMENT.md 文档"
```

使用脚本：
```bash
chmod +x /tmp/deploy-openring.sh
bash /tmp/deploy-openring.sh
```

---

## 用户认证系统 (可选功能)

## 14. 用户认证系统说明 (可选，多用户场景)

### 14.1 认证系统特性

- **用户注册/登录**：支持邮箱密码认证
- **JWT令牌**：无状态用户会话管理
- **数据隔离**：每个用户只能访问自己的数据
- **设备共享**：多用户可使用同一设备上传数据
- **管理员权限**：管理员可查看所有用户数据

### 14.2 首次部署后的初始化

```bash
# 1. 访问登录页面
curl http://your-server-ip/login.html

# 2. 注册第一个管理员用户
curl -X POST http://your-server-ip/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@yourdomain.com",
    "username": "admin",
    "password": "your-secure-password"
  }'

# 3. 将用户提升为管理员 (可选)
sqlite3 /opt/openring-cloud/data/openring.db \
  "UPDATE users SET role='admin' WHERE email='admin@yourdomain.com';"
```

### 14.3 用户数据迁移

如果从旧版本升级，需要将现有数据分配给用户：

```bash
# 查看现有用户
sqlite3 /opt/openring-cloud/data/openring.db "SELECT user_id, email FROM users;"

# 将无主数据分配给特定用户 (替换USER_ID)
USER_ID="your-user-id-here"
sqlite3 /opt/openring-cloud/data/openring.db \
  "UPDATE files SET owner_user_id='$USER_ID' WHERE owner_user_id IS NULL;"
```

---

**部署完成后访问：**
- Web 界面：http://your-server-ip
- 登录页面：http://your-server-ip/login.html
- API 接口：http://your-server-ip/api
- 健康检查：http://your-server-ip/health