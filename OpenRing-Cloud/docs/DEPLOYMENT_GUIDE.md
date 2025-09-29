# OpenRing Cloud Sync 云服务部署指南

## 概述

本文档提供OpenRing智能戒指云端数据同步服务的完整部署指南，包括阿里云ECS、本地服务器等多种部署方式。

## 系统要求

### 服务器最低配置
- **CPU**: 1核心
- **内存**: 1GB RAM
- **存储**: 20GB SSD
- **网络**: 公网IP，1Mbps带宽
- **操作系统**: Ubuntu 18.04+ / CentOS 7+ / Debian 9+

### 软件依赖
- **Node.js**: >= 18.0.0
- **npm**: >= 8.0.0
- **Git**: 用于代码部署
- **PM2**: 进程管理（推荐）
- **Nginx**: 反向代理（可选但推荐）

## 部署方式

### 方式一：阿里云ECS部署（推荐）

#### 1. 购买和配置ECS实例

**购买ECS实例**：
- 地域：选择离用户最近的地域
- 实例规格：t5.small（1核2GB）或更高
- 操作系统：Ubuntu 20.04 LTS
- 网络：专有网络VPC
- 公网带宽：按量付费，1-5Mbps

**安全组配置**：
```bash
# 必须开放的端口
22    # SSH管理
80    # HTTP访问
443   # HTTPS访问（如需SSL）
3000  # 应用端口（可选，建议通过Nginx代理）
```

#### 2. 环境准备

**连接服务器**：
```bash
ssh root@your-server-ip
```

**安装Node.js**：
```bash
# 更新系统
apt update && apt upgrade -y

# 安装Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
apt-get install -y nodejs

# 验证安装
node --version  # 应该显示 v18.x.x
npm --version   # 应该显示 9.x.x
```

**安装PM2进程管理器**：
```bash
npm install -g pm2
```

**安装Nginx（推荐）**：
```bash
apt-get install -y nginx
systemctl enable nginx
systemctl start nginx
```

#### 3. 部署应用

**创建应用目录**：
```bash
mkdir -p /opt/openring
cd /opt/openring
```

**下载代码**：
```bash
# 方式1：Git克隆（推荐）
git clone <your-repository-url> .

# 方式2：手动上传
# 使用scp或SFTP上传整个OpenRing-Cloud目录
```

**安装依赖**：
```bash
cd /opt/openring/backend
npm install --production
```

**创建必要目录**：
```bash
mkdir -p /opt/openring/data
mkdir -p /opt/openring/uploads
mkdir -p /opt/openring/logs
chmod 755 /opt/openring/data
chmod 755 /opt/openring/uploads
chmod 755 /opt/openring/logs
```

#### 4. 配置应用

**创建生产环境配置**：
```bash
cat > /opt/openring/backend/.env << 'EOF'
# 生产环境配置
NODE_ENV=production
PORT=3000
HOST=0.0.0.0

# 数据库配置
DATABASE_PATH=/opt/openring/data/openring.db

# 文件存储配置
UPLOAD_PATH=/opt/openring/uploads
TEMP_PATH=/opt/openring/temp
MAX_FILE_SIZE=104857600

# 安全配置
ENABLE_AUTH=true
API_SECRET=请替换为32位以上的随机字符串
CORS_ORIGINS=http://yourdomain.com,https://yourdomain.com

# 日志配置
ENABLE_FILE_LOG=true
LOG_PATH=/opt/openring/logs
LOG_LEVEL=info
EOF
```

**生成安全的API密钥**：
```bash
# 生成32位随机API密钥
node -e "console.log('API_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
# 将输出的密钥替换到.env文件中的API_SECRET
```

#### 5. 配置PM2

**创建PM2配置文件**：
```bash
cat > /opt/openring/backend/ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'openring-api',
    script: './server.js',
    cwd: '/opt/openring/backend',
    instances: 1,
    exec_mode: 'fork',
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    log_file: '/opt/openring/logs/app.log',
    out_file: '/opt/openring/logs/out.log',
    error_file: '/opt/openring/logs/error.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss'
  }]
};
EOF
```

**启动应用**：
```bash
cd /opt/openring/backend
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

#### 6. 配置Nginx反向代理

**创建Nginx配置**：
```bash
cat > /etc/nginx/sites-available/openring << 'EOF'
server {
    listen 80;
    server_name your-domain.com;  # 替换为你的域名

    # 限制请求体大小（允许大文件上传）
    client_max_body_size 100M;

    # API代理
    location /api/ {
        proxy_pass http://localhost:3000/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # 文件上传超时
        proxy_connect_timeout       60s;
        proxy_send_timeout          60s;
        proxy_read_timeout          60s;
    }

    # 健康检查
    location /health {
        proxy_pass http://localhost:3000/health;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # 前端静态文件
    location / {
        proxy_pass http://localhost:3000/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # 日志配置
    access_log /var/log/nginx/openring.access.log;
    error_log /var/log/nginx/openring.error.log;
}
EOF
```

**启用配置**：
```bash
ln -s /etc/nginx/sites-available/openring /etc/nginx/sites-enabled/
nginx -t
systemctl reload nginx
```

#### 7. SSL证书配置（推荐）

**安装Certbot**：
```bash
apt-get install -y certbot python3-certbot-nginx
```

**获取SSL证书**：
```bash
certbot --nginx -d your-domain.com
```

### 方式二：本地服务器部署

对于本地测试环境，可以简化部署：

```bash
# 1. 克隆代码
git clone <repository-url>
cd OpenRing-Cloud/backend

# 2. 安装依赖
npm install

# 3. 创建配置文件
cp .env.example .env
# 编辑.env文件设置本地配置

# 4. 启动服务
npm start
```

## 部署验证

### 1. 基础功能测试

**健康检查**：
```bash
curl http://your-domain.com/health
# 期望输出：{"status":"healthy","timestamp":"..."}
```

**API测试**：
```bash
curl http://your-domain.com/api
# 期望输出：API端点列表
```

### 2. 完整功能测试

**设备注册测试**：
```bash
curl -X POST http://your-domain.com/api/devices/register \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key" \
  -d '{"deviceId":"test_device","deviceName":"Test Ring"}'
```

**文件上传测试**：
```bash
curl -X POST http://your-domain.com/api/files/upload \
  -H "X-API-Key: your-api-key" \
  -F "deviceId=test_device" \
  -F "file=@test.bin"
```

## 监控和维护

### 1. PM2管理命令

```bash
# 查看应用状态
pm2 status

# 查看日志
pm2 logs openring-api

# 重启应用
pm2 restart openring-api

# 停止应用
pm2 stop openring-api

# 删除应用
pm2 delete openring-api
```

### 2. 日志管理

**查看应用日志**：
```bash
tail -f /opt/openring/logs/app.log
tail -f /opt/openring/logs/error.log
```

**Nginx日志**：
```bash
tail -f /var/log/nginx/openring.access.log
tail -f /var/log/nginx/openring.error.log
```

### 3. 数据库维护

**备份数据库**：
```bash
cp /opt/openring/data/openring.db /opt/openring/data/openring.db.backup.$(date +%Y%m%d)
```

**查看数据库状态**：
```bash
sqlite3 /opt/openring/data/openring.db ".tables"
sqlite3 /opt/openring/data/openring.db "SELECT COUNT(*) FROM files;"
```

### 4. 系统监控

**磁盘空间监控**：
```bash
# 检查上传目录大小
du -sh /opt/openring/uploads/

# 清理旧文件（如果需要）
find /opt/openring/uploads/ -type f -mtime +30 -delete
```

**内存使用监控**：
```bash
pm2 monit
```

## 常见问题解决

### 1. 服务启动失败

**检查端口占用**：
```bash
netstat -tulpn | grep 3000
```

**检查权限问题**：
```bash
chown -R node:node /opt/openring
chmod +x /opt/openring/backend/server.js
```

### 2. 文件上传失败

**检查目录权限**：
```bash
ls -la /opt/openring/uploads/
chmod 755 /opt/openring/uploads/
```

**检查磁盘空间**：
```bash
df -h
```

### 3. 数据库连接问题

**检查数据库文件**：
```bash
ls -la /opt/openring/data/
sqlite3 /opt/openring/data/openring.db ".schema"
```

### 4. API认证问题

**验证API密钥配置**：
```bash
grep API_SECRET /opt/openring/backend/.env
```

## 安全建议

### 1. 防火墙配置

```bash
# 只允许必要端口
ufw enable
ufw allow ssh
ufw allow 'Nginx Full'
ufw deny 3000  # 不直接暴露应用端口
```

### 2. 定期更新

```bash
# 更新系统
apt update && apt upgrade -y

# 更新Node.js依赖
cd /opt/openring/backend
npm audit fix
```

### 3. 备份策略

**创建备份脚本**：
```bash
cat > /opt/openring/backup.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="/opt/openring/backups"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR

# 备份数据库
cp /opt/openring/data/openring.db $BACKUP_DIR/openring_$DATE.db

# 备份配置
cp /opt/openring/backend/.env $BACKUP_DIR/env_$DATE.txt

# 删除7天前的备份
find $BACKUP_DIR -type f -mtime +7 -delete

echo "Backup completed: $DATE"
EOF

chmod +x /opt/openring/backup.sh
```

**设置定时备份**：
```bash
crontab -e
# 添加以下行：每天凌晨2点备份
0 2 * * * /opt/openring/backup.sh
```

## 性能优化

### 1. Node.js优化

**PM2集群模式**（适用于多核服务器）：
```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'openring-api',
    script: './server.js',
    instances: 'max',  // 使用所有CPU核心
    exec_mode: 'cluster',
    // ... 其他配置
  }]
};
```

### 2. Nginx优化

**启用Gzip压缩**：
```nginx
# 在server块中添加
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_types text/plain text/css application/json application/javascript;
```

### 3. 数据库优化

**SQLite性能优化**：
```bash
# 定期重建索引
sqlite3 /opt/openring/data/openring.db "REINDEX;"

# 压缩数据库
sqlite3 /opt/openring/data/openring.db "VACUUM;"
```

---

**部署完成后，记得更新Android客户端的服务器地址为你的实际域名或IP地址！**