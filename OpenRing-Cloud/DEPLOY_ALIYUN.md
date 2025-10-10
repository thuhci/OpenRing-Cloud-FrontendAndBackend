# 阿里云 Linux 3 快速部署指南

> 适用于 Alibaba Cloud Linux 3（基于 CentOS/RHEL）

## 一键部署脚本

SSH连接到阿里云服务器后，复制以下完整脚本运行：

```bash
#!/bin/bash
set -e

echo "🚀 开始部署 OpenRing Cloud Sync..."

# 1. 更新系统并安装依赖
echo "📦 安装系统依赖..."
dnf update -y
dnf install -y curl wget git unzip sqlite

# 2. 安装编译工具
echo "🔧 安装编译工具..."
dnf groupinstall -y 'Development Tools'
dnf install -y python3

# 3. 安装 Node.js 18.x
echo "📦 安装 Node.js 18.x..."
curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
dnf install -y nodejs

# 验证安装
node --version
npm --version

# 4. 安装 PM2
echo "📦 安装 PM2..."
npm install -g pm2

# 5. 创建部署目录
echo "📁 创建部署目录..."
mkdir -p /opt/openring-cloud
cd /opt/openring-cloud

# 6. 克隆代码（请替换为你的仓库地址）
echo "📥 克隆代码..."
echo "⚠️  请手动运行: git clone <your-repo-url> ."
echo "然后继续执行下面的步骤"

# 如果你已经上传了代码，可以跳过git clone，继续执行：

# 7. 安装后端依赖
echo "📦 安装后端依赖..."
cd /opt/openring-cloud/backend
npm install --production

# 验证关键依赖
npm list sqlite3
npm list bcryptjs
npm list jsonwebtoken

# 8. 生成配置文件
echo "⚙️  生成配置文件..."
JWT_SECRET=$(openssl rand -hex 64)
API_SECRET=$(openssl rand -hex 32)

cat > .env << EOF
NODE_ENV=production
PORT=3000
HOST=0.0.0.0
ENABLE_USER_AUTH=true
JWT_SECRET=${JWT_SECRET}
ENABLE_AUTH=false
API_SECRET=${API_SECRET}
DATABASE_PATH=/opt/openring-cloud/data/openring.db
UPLOAD_PATH=/opt/openring-cloud/uploads
TEMP_PATH=/opt/openring-cloud/temp
MAX_FILE_SIZE=104857600
LOG_LEVEL=info
ENABLE_FILE_LOG=true
LOG_PATH=/opt/openring-cloud/logs
CORS_ORIGINS=*
EOF

# 显示密钥
echo ""
echo "=========================================="
echo "🔐 重要：请保存以下密钥到安全位置！"
echo "=========================================="
echo "JWT_SECRET=${JWT_SECRET}"
echo "API_SECRET=${API_SECRET}"
echo "=========================================="
echo ""

# 设置权限
chmod 600 .env

# 9. 创建必要目录
echo "📁 创建数据目录..."
mkdir -p /opt/openring-cloud/{data,uploads,temp,logs}

# 10. 启动应用
echo "🚀 启动应用..."
cd /opt/openring-cloud/backend
pm2 start ecosystem.config.js
pm2 save
pm2 startup

# 11. 配置防火墙
echo "🔥 配置防火墙..."
systemctl start firewalld
systemctl enable firewalld
firewall-cmd --permanent --add-service=ssh
firewall-cmd --permanent --add-port=3000/tcp
firewall-cmd --reload

# 12. 验证部署
echo "✅ 验证部署..."
sleep 3
curl http://localhost:3000/health

echo ""
echo "=========================================="
echo "✅ 部署完成！"
echo "=========================================="
echo "访问地址: http://$(curl -s ifconfig.me):3000"
echo "登录页面: http://$(curl -s ifconfig.me):3000/login.html"
echo "=========================================="
echo ""
echo "⚠️  别忘了在阿里云控制台安全组开放 3000 端口！"
```

## 分步部署（推荐）

如果不想用一键脚本，按以下步骤手动部署：

### 1. 更新系统
```bash
dnf update -y
dnf install -y curl wget git unzip sqlite
```

### 2. 安装编译工具
```bash
dnf groupinstall -y 'Development Tools'
dnf install -y python3
```

### 3. 安装 Node.js 18.x
```bash
curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
dnf install -y nodejs

# 验证
node --version  # 应该显示 v18.x.x
npm --version
```

### 4. 安装 PM2
```bash
npm install -g pm2
pm2 --version
```

### 5. 部署代码
```bash
# 克隆到临时目录
cd /opt
git clone https://github.com/thuhci/OpenRing-Cloud-FrontendAndBackend.git temp-openring

# 移动到正确位置（去掉嵌套的 OpenRing-Cloud 目录）
mv temp-openring/OpenRing-Cloud /opt/openring-cloud
rm -rf temp-openring

# 验证目录结构
ls -la /opt/openring-cloud/
# 应该能看到 backend/ frontend/ 等目录

# 安装依赖
cd /opt/openring-cloud/backend
npm install --production

# 安装 dotenv（必需，用于加载 .env 文件）
npm install dotenv

# 验证关键依赖
npm list sqlite3
npm list bcryptjs
npm list jsonwebtoken
npm list dotenv
```

### 6. 配置 server.js 加载环境变量

```bash
# 在 server.js 第一行添加 dotenv 配置
cd /opt/openring-cloud/backend
sed -i '1i require('\''dotenv'\'').config();' server.js

# 验证
head -3 server.js
# 应该看到第一行是: require('dotenv').config();
```

### 7. 配置环境变量
```bash
cd /opt/openring-cloud/backend

# 生成密钥
JWT_SECRET=$(openssl rand -hex 64)
API_SECRET=$(openssl rand -hex 32)

# 创建 .env 文件
cat > .env << EOF
NODE_ENV=production
PORT=3000
HOST=0.0.0.0
ENABLE_USER_AUTH=true
JWT_SECRET=${JWT_SECRET}
ENABLE_AUTH=false
API_SECRET=${API_SECRET}
DATABASE_PATH=/opt/openring-cloud/data/openring.db
UPLOAD_PATH=/opt/openring-cloud/uploads
TEMP_PATH=/opt/openring-cloud/temp
MAX_FILE_SIZE=104857600
LOG_LEVEL=info
ENABLE_FILE_LOG=true
LOG_PATH=/opt/openring-cloud/logs
CORS_ORIGINS=*
EOF

# 显示密钥（保存这些密钥！）
echo "=========================================="
echo "🔐 请保存以下密钥："
echo "JWT_SECRET=${JWT_SECRET}"
echo "API_SECRET=${API_SECRET}"
echo "=========================================="

# 设置权限
chmod 600 .env
```

### 8. 创建目录
```bash
mkdir -p /opt/openring-cloud/{data,uploads,temp,logs}
```

### 9. 移除前端 CSP 限制（重要）

```bash
# 删除 index.html 中的 CSP meta 标签（否则浏览器会强制 HTTPS）
cd /opt/openring-cloud/frontend
cp index.html index.html.backup
sed -i '/<meta http-equiv="Content-Security-Policy"/d' index.html

# 验证
grep "Content-Security-Policy" index.html
# 应该没有输出
```

### 10. 注释后端的 helmet 安全头（临时，用于 HTTP 部署）

```bash
cd /opt/openring-cloud/backend
cp server.js server.js.backup
sed -i 's/^app\.use(helmet());/\/\/ app.use(helmet());/' server.js

# 验证
grep "helmet();" server.js
# 应该看到被注释了: // app.use(helmet());
```

### 11. 启动应用
```bash
cd /opt/openring-cloud/backend
pm2 start ecosystem.config.js
pm2 save
pm2 startup
# 按照提示执行返回的命令
```

### 9. 配置防火墙
```bash
# 启动防火墙
systemctl start firewalld
systemctl enable firewalld

# 开放端口
firewall-cmd --permanent --add-service=ssh
firewall-cmd --permanent --add-port=3000/tcp
firewall-cmd --reload

# 验证
firewall-cmd --list-all
```

### 10. 配置阿里云安全组
在阿里云控制台配置安全组规则：
- 入方向规则
- 端口范围：3000/3000
- 授权对象：0.0.0.0/0
- 协议：TCP

### 11. 验证部署
```bash
# 检查服务状态
pm2 status

# 检查健康状态
curl http://localhost:3000/health

# 查看日志
pm2 logs openring-cloud --lines 20
```

### 12. 注册第一个用户
```bash
# 方式1: 浏览器访问
# http://你的服务器IP:3000/login.html

# 方式2: 命令行
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@yourdomain.com","password":"your-password"}'
```

## 可选：安装 Nginx

```bash
# 1. 安装 Nginx
dnf install -y nginx

# 2. 创建配置
cat > /etc/nginx/conf.d/openring-cloud.conf << 'EOF'
server {
    listen 80;
    server_name _;
    
    location / {
        root /opt/openring-cloud/frontend;
        try_files $uri $uri/ /index.html;
    }
    
    location /api/ {
        proxy_pass http://localhost:3000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        client_max_body_size 100M;
    }
    
    location /health {
        proxy_pass http://localhost:3000/health;
    }
}
EOF

# 3. 测试配置
nginx -t

# 4. 启动 Nginx
systemctl start nginx
systemctl enable nginx

# 5. 开放 80 端口
firewall-cmd --permanent --add-service=http
firewall-cmd --permanent --add-service=https
firewall-cmd --reload

# 6. 在阿里云安全组开放 80 和 443 端口
```

## 常用命令

```bash
# 查看应用状态
pm2 status

# 查看日志
pm2 logs openring-cloud

# 重启应用
pm2 restart openring-cloud

# 查看用户
sqlite3 /opt/openring-cloud/data/openring.db "SELECT email, role FROM users;"

# 查看防火墙状态
firewall-cmd --list-all
```

## 故障排除

**问题1: npm install 失败**
```bash
# 确保编译工具已安装
dnf groupinstall -y 'Development Tools'
dnf install -y python3

# 重试
cd /opt/openring-cloud/backend
rm -rf node_modules
npm install --production
```

**问题2: 无法访问 3000 端口**
```bash
# 检查防火墙
firewall-cmd --list-all

# 检查阿里云安全组（在控制台）
# 确保开放了 3000 端口

# 检查应用是否运行
pm2 status
netstat -tlnp | grep 3000
```

**问题3: 数据库错误**
```bash
# 检查目录权限
ls -la /opt/openring-cloud/data/

# 检查环境变量
cat /opt/openring-cloud/backend/.env

# 查看日志
pm2 logs openring-cloud --err
```

## 访问地址

- Web 界面：`http://你的服务器IP:3000`
- 登录页面：`http://你的服务器IP:3000/login.html`
- API：`http://你的服务器IP:3000/api`
- 健康检查：`http://你的服务器IP:3000/health`

配置 Nginx 后：
- Web 界面：`http://你的服务器IP`
- 登录页面：`http://你的服务器IP/login.html`

---

**详细文档**: 参考 [DEPLOYMENT.md](DEPLOYMENT.md) 中的 CentOS 部分
