# OpenRing 云端同步系统技术设计文档

## 1. 系统架构总览

### 1.1 整体架构图
```
┌─────────────────┐    HTTP/HTTPS    ┌─────────────────┐    文件存储    ┌─────────────────┐
│   Android App   │ ◄──────────────► │   云端后端API    │ ◄──────────► │   文件系统/OSS   │
│                 │                  │   (Node.js)     │              │                 │
└─────────────────┘                  └─────────────────┘              └─────────────────┘
                                              │                                  │
                                              ▼                                  ▼
                                     ┌─────────────────┐              ┌─────────────────┐
                                     │   数据库        │              │   Web前端界面    │
                                     │   (SQLite)      │              │   (HTML/JS)     │
                                     └─────────────────┘              └─────────────────┘
```

### 1.2 技术栈选型
- **Android端**: Java + OkHttp + SharedPreferences
- **后端API**: Node.js + Express + SQLite + Multer
- **前端界面**: HTML5 + CSS3 + JavaScript + Chart.js
- **部署**: 阿里云ECS + Nginx + PM2

## 2. 数据格式和接口规范

### 2.1 戒指数据文件格式
```
文件命名规范: {userId}_{timestamp}_{dataType}.bin
示例: user001_20240922143000_7.bin

解析后的数据结构:
{
  "userId": "user001",
  "deviceId": "ring_mac_address",
  "timestamp": "2024-09-22 14:30:00",
  "dataType": 7,
  "dataTypeDesc": "IR+Red+Green+Temp+3-Axis",
  "fileSize": 1024,
  "rawData": "十六进制字符串",
  "parsedData": [
    {
      "sequence": 1,
      "green": 12345,
      "red": 23456,
      "ir": 34567,
      "accX": 123,
      "accY": 456,
      "accZ": 789,
      "gyroX": 111,
      "gyroY": 222,
      "gyroZ": 333,
      "temp0": 3600,
      "temp1": 3650,
      "temp2": 3700
    }
  ]
}
```

### 2.2 云端API接口规范

#### 基础配置
```
Base URL: https://your-domain.com/api
Content-Type: application/json
Authentication: Bearer token 或 API Key
```

#### 2.2.1 设备管理接口
```javascript
// 注册设备
POST /api/devices/register
{
  "deviceId": "ring_mac_address",
  "deviceName": "Ring Device",
  "userId": "user001" // 可选，用于用户系统
}

// 获取设备列表
GET /api/devices
Response: {
  "code": 200,
  "data": [
    {
      "deviceId": "ring_mac_address",
      "deviceName": "Ring Device",
      "userId": "user001",
      "lastSeen": "2024-09-22T14:30:00Z",
      "totalFiles": 15,
      "totalSize": "2.5MB"
    }
  ]
}
```

#### 2.2.2 文件上传接口
```javascript
// 上传数据文件
POST /api/files/upload
Content-Type: multipart/form-data
{
  "file": File,
  "deviceId": "ring_mac_address",
  "metadata": {
    "originalPath": "/Documents/Sample/RingLog/Downloads/user001_20240922143000_7.bin",
    "uploadTime": "2024-09-22T14:35:00Z"
  }
}

Response: {
  "code": 200,
  "message": "File uploaded successfully",
  "data": {
    "fileId": "uuid-string",
    "fileName": "user001_20240922143000_7.bin",
    "fileSize": 1024,
    "uploadTime": "2024-09-22T14:35:00Z"
  }
}
```

#### 2.2.3 文件管理接口
```javascript
// 获取设备文件列表
GET /api/files?deviceId=ring_mac_address&limit=20&offset=0
Response: {
  "code": 200,
  "data": {
    "total": 15,
    "files": [
      {
        "fileId": "uuid-string",
        "fileName": "user001_20240922143000_7.bin",
        "fileSize": 1024,
        "dataType": 7,
        "dataTypeDesc": "IR+Red+Green+Temp+3-Axis",
        "userId": "user001",
        "recordTime": "2024-09-22 14:30:00",
        "uploadTime": "2024-09-22T14:35:00Z",
        "downloadUrl": "/api/files/download/uuid-string"
      }
    ]
  }
}

// 下载文件
GET /api/files/download/{fileId}
Response: Binary file data
```

#### 2.2.4 数据可视化接口
```javascript
// 获取解析后的数据用于可视化
GET /api/files/{fileId}/data?startTime=xxx&endTime=xxx&channels=green,red,ir
Response: {
  "code": 200,
  "data": {
    "metadata": {
      "fileName": "user001_20240922143000_7.bin",
      "dataType": 7,
      "sampleRate": 25,
      "duration": 300
    },
    "channels": {
      "green": [12345, 12346, 12347, ...],
      "red": [23456, 23457, 23458, ...],
      "ir": [34567, 34568, 34569, ...],
      "accX": [123, 124, 125, ...],
      "timestamps": ["2024-09-22T14:30:00.000Z", "2024-09-22T14:30:00.040Z", ...]
    }
  }
}
```

## 3. Android端实现方案

### 3.1 云服务器配置模块

#### 3.1.1 配置界面设计
在RingSettingsActivity中新增配置区域：
```xml
<!-- 云服务器配置区域 -->
<LinearLayout
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:orientation="vertical"
    android:background="@android:color/white"
    android:padding="16dp"
    android:layout_margin="16dp">

    <TextView android:text="☁️ 云端同步设置" />
    <EditText android:id="@+id/serverUrlInput" android:hint="服务器地址" />
    <EditText android:id="@+id/apiKeyInput" android:hint="API密钥(可选)" />
    <Button android:id="@+id/testConnectionButton" android:text="测试连接" />
    <TextView android:id="@+id/connectionStatus" />
</LinearLayout>
```

#### 3.1.2 配置存储方案
```java
// SharedPreferences键名统一定义
public class CloudConfig {
    public static final String PREF_NAME = "CloudSettings";
    public static final String KEY_SERVER_URL = "server_url";
    public static final String KEY_API_KEY = "api_key";
    public static final String KEY_ENABLED = "cloud_sync_enabled";
    public static final String KEY_LAST_SYNC = "last_sync_time";

    // 默认配置
    public static final String DEFAULT_SERVER_URL = "https://your-domain.com/api";
}
```

### 3.2 数据上传模块

#### 3.2.1 上传服务类设计
```java
public class CloudSyncService {
    private static final String TAG = "CloudSyncService";
    private static final String DOWNLOAD_DIR = "/Sample/RingLog/Downloads/";
    private static final String BATCH_DOWNLOAD_DIR = "/Sample/RingLog/BatchDownloads/";

    // 扫描本地文件
    public List<File> scanLocalFiles()

    // 上传单个文件
    public boolean uploadFile(File file, String deviceId)

    // 批量上传
    public void uploadAllFiles(UploadProgressCallback callback)

    // 检查文件是否已上传
    public boolean isFileUploaded(File file)
}
```

#### 3.2.2 上传状态管理
```java
public enum UploadStatus {
    PENDING("待上传"),
    UPLOADING("上传中"),
    COMPLETED("已上传"),
    FAILED("上传失败");
}

public class FileUploadInfo {
    public String filePath;
    public String fileName;
    public long fileSize;
    public UploadStatus status;
    public String errorMessage;
    public long uploadTime;
}
```

### 3.3 Dashboard状态显示

#### 3.3.1 UI组件设计
在MainActivity的Dashboard中添加：
```xml
<!-- 云端同步状态区域 -->
<LinearLayout
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:orientation="vertical"
    android:background="@android:color/white"
    android:padding="16dp"
    android:layout_margin="16dp">

    <TextView android:text="☁️ 云端同步状态" />
    <TextView android:id="@+id/syncStatusText" />
    <ProgressBar android:id="@+id/uploadProgressBar" />
    <TextView android:id="@+id/uploadStatsText" />
    <Button android:id="@+id/manualSyncButton" android:text="手动同步" />
</LinearLayout>
```

## 4. 云端后端实现方案

### 4.1 项目结构
```
backend/
├── server.js              # 入口文件
├── package.json
├── config/
│   ├── database.js         # 数据库配置
│   └── storage.js          # 文件存储配置
├── routes/
│   ├── devices.js          # 设备管理路由
│   ├── files.js            # 文件管理路由
│   └── data.js             # 数据可视化路由
├── models/
│   ├── Device.js           # 设备模型
│   ├── File.js             # 文件模型
│   └── database.js         # 数据库操作
├── services/
│   ├── fileParser.js       # 文件解析服务
│   └── uploadHandler.js    # 上传处理服务
├── middleware/
│   ├── auth.js             # 认证中间件
│   └── upload.js           # 文件上传中间件
└── utils/
    ├── logger.js           # 日志工具
    └── response.js         # 响应格式化工具
```

### 4.2 数据库表设计
```sql
-- 设备表
CREATE TABLE devices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id VARCHAR(50) UNIQUE NOT NULL,
    device_name VARCHAR(100),
    user_id VARCHAR(50),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME,
    total_files INTEGER DEFAULT 0,
    total_size BIGINT DEFAULT 0
);

-- 文件表
CREATE TABLE files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_id VARCHAR(36) UNIQUE NOT NULL,
    device_id VARCHAR(50) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size BIGINT NOT NULL,
    data_type INTEGER,
    data_type_desc VARCHAR(100),
    user_id VARCHAR(50),
    record_time DATETIME,
    upload_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    parsed BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (device_id) REFERENCES devices(device_id)
);

-- 解析数据表（用于可视化）
CREATE TABLE parsed_data (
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
);
```

### 4.3 文件解析服务
```javascript
class FileParser {
    // 解析戒指数据文件
    static parseRingDataFile(filePath) {
        // 1. 从文件名解析基本信息
        const fileInfo = this.parseFileName(fileName);

        // 2. 读取并解析十六进制数据
        const rawData = fs.readFileSync(filePath, 'utf8');
        const parsedData = this.parseHexData(rawData, fileInfo.dataType);

        return {
            metadata: fileInfo,
            data: parsedData
        };
    }

    // 解析数据类型对应的传感器数据
    static parseHexData(hexString, dataType) {
        // 根据dataType确定数据结构
        // dataType 7: IR+Red+Green+Temp+3-Axis
        // 每个数据包: 30字节 = 4+4+4+2+2+2+2+2+2+2+2+2
    }
}
```

## 5. 前端Web界面实现方案

### 5.1 页面结构
```
frontend/
├── index.html              # 主页面
├── css/
│   ├── main.css            # 主样式
│   └── responsive.css      # 响应式样式
├── js/
│   ├── main.js             # 主逻辑
│   ├── api.js              # API调用
│   ├── visualization.js    # 数据可视化
│   └── utils.js            # 工具函数
└── libs/
    ├── chart.js            # 图表库
    └── moment.js           # 时间处理库
```

### 5.2 响应式设计规范
```css
/* 断点定义 */
@media (max-width: 480px) { /* 手机竖屏 */ }
@media (max-width: 768px) { /* 手机横屏/小平板 */ }
@media (max-width: 1024px) { /* 平板 */ }
@media (min-width: 1025px) { /* 桌面 */ }

/* 布局适配 */
.container {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 20px;
}

.grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 20px;
}
```

### 5.3 数据可视化组件
```javascript
class DataVisualization {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.charts = {};
    }

    // 渲染多通道波形图
    renderMultiChannelChart(data) {
        const channels = ['green', 'red', 'ir', 'accX', 'accY', 'accZ'];
        channels.forEach(channel => {
            this.createChannelChart(channel, data.channels[channel]);
        });
    }

    // 创建单通道图表
    createChannelChart(channel, data) {
        // 使用Chart.js创建图表
    }
}
```

## 6. 配置参数统一定义

### 6.1 Android端配置
```java
public class AppConstants {
    // 网络配置
    public static final int HTTP_TIMEOUT = 30000; // 30秒
    public static final int UPLOAD_CHUNK_SIZE = 1024 * 1024; // 1MB

    // 文件路径
    public static final String BASE_DOWNLOAD_PATH = "/Sample/RingLog/Downloads/";
    public static final String BATCH_DOWNLOAD_PATH = "/Sample/RingLog/BatchDownloads/";

    // 上传配置
    public static final int MAX_RETRY_COUNT = 3;
    public static final long RETRY_DELAY = 5000; // 5秒
}
```

### 6.2 后端配置
```javascript
module.exports = {
    server: {
        port: process.env.PORT || 3000,
        host: '0.0.0.0'
    },
    database: {
        path: process.env.DATABASE_PATH || './data/openring.db'
    },
    upload: {
        path: process.env.UPLOAD_PATH || './uploads',
        maxFileSize: 100 * 1024 * 1024, // 100MB
        allowedTypes: ['.bin', '.txt', '.log']
    },
    security: {
        apiSecret: process.env.API_SECRET || 'your-secret-key',
        enableAuth: process.env.ENABLE_AUTH === 'true'
    }
};
```

## 7. 错误处理和状态码规范

### 7.1 HTTP状态码
```javascript
const StatusCodes = {
    SUCCESS: 200,
    CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    PAYLOAD_TOO_LARGE: 413,
    INTERNAL_ERROR: 500
};
```

### 7.2 业务错误码
```javascript
const ErrorCodes = {
    INVALID_DEVICE_ID: 1001,
    FILE_NOT_FOUND: 1002,
    PARSE_ERROR: 1003,
    UPLOAD_FAILED: 1004,
    DATABASE_ERROR: 1005
};
```

### 7.3 统一响应格式
```javascript
{
    "code": 200,
    "message": "success",
    "data": {...},
    "timestamp": "2024-09-22T14:30:00Z"
}

// 错误响应
{
    "code": 400,
    "message": "Invalid request",
    "error": {
        "errorCode": 1001,
        "details": "Device ID is required"
    },
    "timestamp": "2024-09-22T14:30:00Z"
}
```

## 8. 安全考虑

### 8.1 认证机制
```javascript
// API Key认证（简单方案）
const authMiddleware = (req, res, next) => {
    const apiKey = req.headers['x-api-key'];
    if (!apiKey || apiKey !== config.security.apiSecret) {
        return res.status(401).json({
            code: 401,
            message: 'Unauthorized'
        });
    }
    next();
};
```

### 8.2 文件安全
```javascript
// 文件类型验证
const allowedExtensions = ['.bin', '.txt', '.log'];
const isValidFileType = (filename) => {
    const ext = path.extname(filename).toLowerCase();
    return allowedExtensions.includes(ext);
};

// 文件大小限制
const fileSizeLimit = 100 * 1024 * 1024; // 100MB
```

## 9. 部署和监控

### 9.1 环境变量配置
```bash
# .env文件
NODE_ENV=production
PORT=3000
DATABASE_PATH=/opt/openring/data/openring.db
UPLOAD_PATH=/opt/openring/uploads
API_SECRET=your-secret-key-here
ENABLE_AUTH=true
```

### 9.2 健康检查接口
```javascript
// GET /health
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: package.version,
        database: 'connected',
        storage: 'available'
    });
});
```

## 10. 开发优先级和依赖关系

### 10.1 开发阶段划分
```
第一阶段（基础功能）:
├── Android端设置界面改造
├── 云端后端API基础接口
└── 基础文件上传下载功能

第二阶段（完整功能）:
├── Android端Dashboard状态显示
├── 数据上传逻辑完善
└── 前端Web界面开发

第三阶段（高级功能）:
├── 数据可视化功能
├── 文件解析和图表展示
└── 性能优化

第四阶段（部署完善）:
├── 部署文档完善
├── 监控和日志系统
└── 安全加固
```

### 10.2 模块依赖关系
```
云端后端API ← Android端上传功能
     ↓
前端Web界面 ← 数据可视化功能
     ↓
部署文档 ← 所有功能模块
```

### 10.3 关键里程碑检查点
1. **API接口联调通过** - 确保Android端能成功上传文件
2. **Web界面数据显示** - 确保前端能正确展示上传的文件
3. **数据解析正确** - 确保能正确解析戒指数据格式
4. **部署测试通过** - 确保在阿里云环境下正常运行

## 11. 测试策略

### 11.1 单元测试
```javascript
// 后端测试用例示例
describe('FileParser', () => {
    test('应能正确解析戒指数据文件名', () => {
        const result = FileParser.parseFileName('user001_20240922143000_7.bin');
        expect(result.userId).toBe('user001');
        expect(result.dataType).toBe(7);
    });
});
```

### 11.2 集成测试
- Android端与后端API联调测试
- 文件上传下载完整流程测试
- 前端数据展示功能测试

### 11.3 用户验收测试
- 完整的数据同步流程验证
- 多设备数据管理验证
- 响应式界面兼容性验证

## 12. 性能考虑

### 12.1 文件处理性能
- 大文件分块上传（1MB每块）
- 异步文件解析，避免阻塞
- 数据库批量插入优化

### 12.2 前端性能
- 大数据集分页加载
- 图表数据采样显示
- 图片和静态资源缓存

### 12.3 服务器性能
- 文件存储目录结构优化
- 数据库索引配置
- Nginx静态文件缓存

## 13. 故障处理预案

### 13.1 常见问题处理
```javascript
// 文件上传失败重试机制
const uploadWithRetry = async (file, maxRetries = 3) => {
    for (let i = 0; i < maxRetries; i++) {
        try {
            return await uploadFile(file);
        } catch (error) {
            if (i === maxRetries - 1) throw error;
            await sleep(Math.pow(2, i) * 1000); // 指数退避
        }
    }
};
```

### 13.2 数据恢复策略
- 定期数据库备份
- 文件存储冗余备份
- 上传失败文件本地保留机制

---
**文档版本**: 1.0
**创建时间**: 2025-09-22
**最后更新**: 2025-09-22

**重要说明**:
1. 本文档是整个项目的技术设计蓝图，所有开发工作必须严格按照此设计执行
2. 任何修改都需要先更新本文档，确保前后一致性
3. 接口格式、数据结构、配置参数等一旦确定，不得随意更改
4. 所有模块开发完成后，需要根据实际实现情况更新本文档
5. 开发过程中如发现设计问题，必须先在本文档中更正，再进行代码修改