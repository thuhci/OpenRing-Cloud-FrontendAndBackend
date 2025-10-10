# OpenRing Cloud Sync Service

OpenRing smart ring cloud data synchronization service, providing file upload, device management and data visualization functions.

## Project Structure

```
OpenRing-Cloud/
├── backend/                 # Node.js backend API service
│   ├── config/             # Configuration files
│   ├── routes/             # API routes
│   ├── server.js           # Main server file
│   └── package.json        # Dependencies configuration
├── frontend/               # Web frontend interface
├── docs/                   # Project documentation
└── README.md              # Project description
```

## Features

### Backend API
- ✅ Device registration and management
- ✅ File upload and download
- ✅ Database storage (SQLite)
- ✅ RESTful API design
- ✅ File type validation
- ✅ Error handling and logging
- ✅ Health check endpoint

### Frontend Interface
- 🚧 Responsive Web interface
- 🚧 Device management page
- 🚧 File management and download
- 🚧 Data visualization charts

## Quick Start

### Environment Requirements
- Node.js >= 18.0.0
- npm >= 8.0.0

### Installation and Running

1. **Install dependencies**
```bash
cd backend
npm install
```

2. **Start development server**
```bash
npm run dev
```

3. **Start production server**
```bash
npm start
```

### Environment Variables Configuration

Create `.env` file:
```env
NODE_ENV=production
PORT=3000
DATABASE_PATH=/opt/openring/data/openring.db
UPLOAD_PATH=/opt/openring/uploads
API_SECRET=your-secret-key-here
ENABLE_AUTH=true
```

## Deployment Guide - Alibaba Cloud Linux 3

> Applicable for Alibaba Cloud Linux 3 (based on CentOS/RHEL)

### One-Click Deployment Script

After SSH connection to Alibaba Cloud server, copy and run the following complete script:

```bash
#!/bin/bash
set -e

echo "🚀 Starting deployment of OpenRing Cloud Sync..."

# 1. Update system and install dependencies
echo "📦 Installing system dependencies..."
dnf update -y
dnf install -y curl wget git unzip sqlite

# 2. Install build tools
echo "🔧 Installing build tools..."
dnf groupinstall -y 'Development Tools'
dnf install -y python3

# 3. Install Node.js 18.x
echo "📦 Installing Node.js 18.x..."
curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
dnf install -y nodejs

# Verify installation
node --version
npm --version

# 4. Install PM2
echo "📦 Installing PM2..."
npm install -g pm2

# 5. Create deployment directory
echo "📁 Creating deployment directory..."
mkdir -p /opt/openring-cloud
cd /opt/openring-cloud

# 6. Clone code (please replace with your repository URL)
echo "📥 Cloning code..."
echo "⚠️  Please manually run: git clone <your-repo-url> ."
echo "Then continue with the following steps"

# If you've already uploaded the code, you can skip git clone and continue:

# 7. Install backend dependencies
echo "📦 Installing backend dependencies..."
cd /opt/openring-cloud/backend
npm install --production

# Verify key dependencies
npm list sqlite3
npm list bcryptjs
npm list jsonwebtoken

# 8. Generate configuration file
echo "⚙️  Generating configuration file..."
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

# Display secrets
echo ""
echo "=========================================="
echo "🔐 Important: Please save the following secrets to a secure location!"
echo "=========================================="
echo "JWT_SECRET=${JWT_SECRET}"
echo "API_SECRET=${API_SECRET}"
echo "=========================================="
echo ""

# Set permissions
chmod 600 .env

# 9. Create necessary directories
echo "📁 Creating data directories..."
mkdir -p /opt/openring-cloud/{data,uploads,temp,logs}

# 10. Start application
echo "🚀 Starting application..."
cd /opt/openring-cloud/backend
pm2 start ecosystem.config.js
pm2 save
pm2 startup

# 11. Configure firewall
echo "🔥 Configuring firewall..."
systemctl start firewalld
systemctl enable firewalld
firewall-cmd --permanent --add-service=ssh
firewall-cmd --permanent --add-port=3000/tcp
firewall-cmd --reload

# 12. Verify deployment
echo "✅ Verifying deployment..."
sleep 3
curl http://localhost:3000/health

echo ""
echo "=========================================="
echo "✅ Deployment completed!"
echo "=========================================="
echo "Access URL: http://$(curl -s ifconfig.me):3000"
echo "Login page: http://$(curl -s ifconfig.me):3000/login.html"
echo "=========================================="
echo ""
echo "⚠️  Don't forget to open port 3000 in Alibaba Cloud console security group!"
```

### Step-by-Step Deployment (Recommended)

If you don't want to use the one-click script, follow these steps for manual deployment:

#### 1. Update system
```bash
dnf update -y
dnf install -y curl wget git unzip sqlite
```

#### 2. Install build tools
```bash
dnf groupinstall -y 'Development Tools'
dnf install -y python3
```

#### 3. Install Node.js 18.x
```bash
curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
dnf install -y nodejs

# Verify
node --version  # Should show v18.x.x
npm --version
```

#### 4. Install PM2
```bash
npm install -g pm2
pm2 --version
```

#### 5. Deploy code
```bash
# Clone to temporary directory
cd /opt
git clone https://github.com/thuhci/OpenRing-Cloud-FrontendAndBackend.git temp-openring

# Move to correct location (remove nested OpenRing-Cloud directory)
mv temp-openring/OpenRing-Cloud /opt/openring-cloud
rm -rf temp-openring

# Verify directory structure
ls -la /opt/openring-cloud/
# Should see backend/ frontend/ etc. directories

# Install dependencies
cd /opt/openring-cloud/backend
npm install --production

# Install dotenv (required for loading .env file)
npm install dotenv

# Verify key dependencies
npm list sqlite3
npm list bcryptjs
npm list jsonwebtoken
npm list dotenv
```

#### 6. Configure server.js to load environment variables

```bash
# Add dotenv configuration at the first line of server.js
cd /opt/openring-cloud/backend
sed -i '1i require('\''dotenv'\'').config();' server.js

# Verify
head -3 server.js
# Should see the first line: require('dotenv').config();
```

#### 7. Configure environment variables
```bash
cd /opt/openring-cloud/backend

# Generate secrets
JWT_SECRET=$(openssl rand -hex 64)
API_SECRET=$(openssl rand -hex 32)

# Create .env file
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

# Display secrets (save these!)
echo "=========================================="
echo "🔐 Please save the following secrets:"
echo "JWT_SECRET=${JWT_SECRET}"
echo "API_SECRET=${API_SECRET}"
echo "=========================================="

# Set permissions
chmod 600 .env
```

#### 8. Create directories
```bash
mkdir -p /opt/openring-cloud/{data,uploads,temp,logs}
```

#### 9. Remove frontend CSP restrictions (Important)

```bash
# Delete CSP meta tag in index.html (otherwise browser will force HTTPS)
cd /opt/openring-cloud/frontend
cp index.html index.html.backup
sed -i '/<meta http-equiv="Content-Security-Policy"/d' index.html

# Verify
grep "Content-Security-Policy" index.html
# Should have no output
```

#### 10. Comment out backend helmet security headers (temporary, for HTTP deployment)

```bash
cd /opt/openring-cloud/backend
cp server.js server.js.backup
sed -i 's/^app\.use(helmet());/\/\/ app.use(helmet());/' server.js

# Verify
grep "helmet();" server.js
# Should see commented: // app.use(helmet());
```

#### 11. Start application
```bash
cd /opt/openring-cloud/backend
pm2 start ecosystem.config.js
pm2 save
pm2 startup
# Follow the instructions to execute the returned command
```

#### 12. Configure firewall
```bash
# Start firewall
systemctl start firewalld
systemctl enable firewalld

# Open ports
firewall-cmd --permanent --add-service=ssh
firewall-cmd --permanent --add-port=3000/tcp
firewall-cmd --reload

# Verify
firewall-cmd --list-all
```

#### 13. Configure Alibaba Cloud security group
In Alibaba Cloud console, configure security group rules:
- Inbound rules
- Port range: 3000/3000
- Authorization object: 0.0.0.0/0
- Protocol: TCP

#### 14. Verify deployment
```bash
# Check service status
pm2 status

# Check health status
curl http://localhost:3000/health

# View logs
pm2 logs openring-cloud --lines 20
```

#### 15. Register first user
```bash
# Method 1: Browser access
# http://your-server-IP:3000/login.html

# Method 2: Command line
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@yourdomain.com","password":"your-password"}'
```

### Optional: Install Nginx

```bash
# 1. Install Nginx
dnf install -y nginx

# 2. Create configuration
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

# 3. Test configuration
nginx -t

# 4. Start Nginx
systemctl start nginx
systemctl enable nginx

# 5. Open port 80
firewall-cmd --permanent --add-service=http
firewall-cmd --permanent --add-service=https
firewall-cmd --reload

# 6. Open ports 80 and 443 in Alibaba Cloud security group
```

### Common Commands

```bash
# View application status
pm2 status

# View logs
pm2 logs openring-cloud

# Restart application
pm2 restart openring-cloud

# View users
sqlite3 /opt/openring-cloud/data/openring.db "SELECT email, role FROM users;"

# View firewall status
firewall-cmd --list-all
```

### Troubleshooting

**Issue 1: npm install failed**
```bash
# Ensure build tools are installed
dnf groupinstall -y 'Development Tools'
dnf install -y python3

# Retry
cd /opt/openring-cloud/backend
rm -rf node_modules
npm install --production
```

**Issue 2: Cannot access port 3000**
```bash
# Check firewall
firewall-cmd --list-all

# Check Alibaba Cloud security group (in console)
# Ensure port 3000 is open

# Check if application is running
pm2 status
netstat -tlnp | grep 3000
```

**Issue 3: Database error**
```bash
# Check directory permissions
ls -la /opt/openring-cloud/data/

# Check environment variables
cat /opt/openring-cloud/backend/.env

# View logs
pm2 logs openring-cloud --err
```

### Access URLs

- Web interface: `http://your-server-IP:3000`
- Login page: `http://your-server-IP:3000/login.html`
- API: `http://your-server-IP:3000/api`
- Health check: `http://your-server-IP:3000/health`

After configuring Nginx:
- Web interface: `http://your-server-IP`
- Login page: `http://your-server-IP/login.html`

---

**Detailed documentation**: Refer to CentOS section in [DEPLOYMENT.md](DEPLOYMENT.md)

## License

MIT License

## Related Projects

- [OpenRing Android App](../OpenRing/) - Android client application
