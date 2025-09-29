# OpenRing Cloud Sync Service

OpenRing智能戒指云端数据同步服务，提供文件上传、设备管理和数据可视化功能。

## 项目结构

```
OpenRing-Cloud/
├── backend/                 # Node.js后端API服务
│   ├── config/             # 配置文件
│   ├── routes/             # API路由
│   ├── server.js           # 主服务器文件
│   └── package.json        # 依赖配置
├── frontend/               # Web前端界面
├── docs/                   # 项目文档
├── DEVELOPMENT_PROGRESS.md # 开发进度跟踪
└── README.md              # 项目说明
```

## 功能特性

### 后端API
- ✅ 设备注册和管理
- ✅ 文件上传和下载
- ✅ 数据库存储（SQLite）
- ✅ RESTful API设计
- ✅ 文件类型验证
- ✅ 错误处理和日志
- ✅ 健康检查端点

### 前端界面
- 🚧 响应式Web界面
- 🚧 设备管理页面
- 🚧 文件管理和下载
- 🚧 数据可视化图表

## 快速开始

### 环境要求
- Node.js >= 18.0.0
- npm >= 8.0.0

### 安装和运行

1. **安装依赖**
```bash
cd backend
npm install
```

2. **启动开发服务**
```bash
npm run dev
```

3. **启动生产服务**
```bash
npm start
```

### 环境变量配置

创建 `.env` 文件：
```env
NODE_ENV=production
PORT=3000
DATABASE_PATH=/opt/openring/data/openring.db
UPLOAD_PATH=/opt/openring/uploads
API_SECRET=your-secret-key-here
ENABLE_AUTH=true
```

## API文档

### 基础信息
- **Base URL**: `http://localhost:3000/api`
- **认证方式**: API Key (Header: `X-API-Key`)

### 主要端点

#### 健康检查
```
GET /health
```

#### 设备管理
```
POST /api/devices/register     # 注册设备
GET  /api/devices              # 获取设备列表
GET  /api/devices/:deviceId    # 获取设备详情
PUT  /api/devices/:deviceId    # 更新设备信息
```

#### 文件管理
```
POST /api/files/upload         # 上传文件
GET  /api/files                # 获取文件列表
GET  /api/files/download/:fileId # 下载文件
DELETE /api/files/:fileId      # 删除文件
```

## 数据格式

### 文件上传
```javascript
Content-Type: multipart/form-data

{
  "file": File,                    // 数据文件
  "deviceId": "ring_mac_address",  // 设备ID
  "metadata": {                    // 元数据（可选）
    "originalPath": "...",
    "uploadTime": "2024-09-22T14:35:00Z"
  }
}
```

### API响应格式
```javascript
{
  "code": 200,
  "message": "success",
  "data": {...},
  "timestamp": "2024-09-22T14:30:00Z"
}
```

## 部署指南

详细部署说明请参考：[docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md)

### 快速部署到阿里云

1. **服务器准备**
```bash
# 安装Node.js和PM2
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
sudo npm install -g pm2
```

2. **部署应用**
```bash
# 克隆项目
git clone <repository-url>
cd OpenRing-Cloud/backend

# 安装依赖
npm install --production

# 启动服务
pm2 start server.js --name openring-api
pm2 save
pm2 startup
```

3. **配置Nginx**
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location /api/ {
        proxy_pass http://localhost:3000/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location / {
        root /opt/openring/frontend;
        try_files $uri /index.html;
    }
}
```

## 开发说明

### 项目技术栈
- **后端**: Node.js + Express + SQLite
- **前端**: HTML5 + CSS3 + JavaScript + Chart.js
- **部署**: PM2 + Nginx

### 开发规范
1. 严格按照技术设计文档实现
2. 保持API接口格式统一
3. 完善的错误处理
4. 详细的日志记录

### 测试
```bash
# 健康检查
curl http://localhost:3000/health

# 设备注册
curl -X POST http://localhost:3000/api/devices/register \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"test_device","deviceName":"Test Ring"}'

# 文件上传测试
curl -X POST http://localhost:3000/api/files/upload \
  -F "deviceId=test_device" \
  -F "file=@test.bin"
```

## 许可证

MIT License

## 相关项目

- [OpenRing Android App](../OpenRing/) - Android客户端应用