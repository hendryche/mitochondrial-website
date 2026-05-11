#!/bin/bash

#========================================
# 线粒体家庭联盟 - Linux 部署脚本
# 支持: Ubuntu 22.04 / Debian 12
#========================================

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  线粒体家庭联盟 - 自动化部署脚本${NC}"
echo -e "${GREEN}========================================${NC}"

# 检测是否为root用户
if [ "$EUID" -ne 0 ]; then 
    echo -e "${RED}请使用 sudo 运行此脚本${NC}"
    exit 1
fi

# 1. 更新系统
echo -e "\n${YELLOW}[1/6] 更新系统软件包...${NC}"
apt update && apt upgrade -y

# 2. 安装 Node.js 20.x
echo -e "\n${YELLOW}[2/6] 安装 Node.js 20.x...${NC}"
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs
node -v
npm -v

# 3. 安装 Nginx
echo -e "\n${YELLOW}[3/6] 安装 Nginx...${NC}"
apt install -y nginx
systemctl enable nginx
systemctl start nginx

# 4. 创建应用目录
echo -e "\n${YELLOW}[4/6] 创建应用目录...${NC}"
mkdir -p /var/www/mitochondrial
mkdir -p /var/www/mitochondrial-api
chown -R www-data:www-data /var/www/mitochondrial
chown -R www-data:www-data /var/www/mitochondrial-api

# 5. 安装 API 服务依赖
echo -e "\n${YELLOW}[5/6] 安装 API 服务依赖...${NC}"
cd /var/www/mitochondrial-api
npm init -y
npm install express better-sqlite3 cors helmet

# 复制 API 服务文件
cp /root/mitochondrial-server.js /var/www/mitochondrial-api/server.js 2>/dev/null || \
cp server.js /var/www/mitochondrial-api/server.js 2>/dev/null || \
echo "请手动复制 server.js 到 /var/www/mitochondrial-api/"

# 创建 Systemd 服务
cat > /etc/systemd/system/mitochondrial-api.service << 'EOF'
[Unit]
Description=Mitochondrial Alliance API Service
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/mitochondrial-api
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=API_KEY=change-this-to-a-secure-key
ExecStart=/usr/bin/node /var/www/mitochondrial-api/server.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable mitochondrial-api
systemctl start mitochondrial-api

# 6. 配置 Nginx
echo -e "\n${YELLOW}[6/6] 配置 Nginx...${NC}"

cat > /etc/nginx/sites-available/mitochondrial << 'EOF'
# 静态网站配置
server {
    listen 80;
    server_name _;
    
    root /var/www/mitochondrial;
    index index.html;

    # 启用 gzip 压缩
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_proxied expired no-cache no-store private auth;
    gzip_types text/plain text/css text/xml text/javascript application/x-javascript application/xml application/javascript application/json;

    # 安全头
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # 静态资源缓存
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
        access_log off;
    }

    # API 反向代理
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 60s;
    }

    # 默认入口文件
    location / {
        try_files $uri $uri/ /index.html;
    }

    # 禁止访问隐藏文件
    location ~ /\. {
        deny all;
    }
}
EOF

# 启用配置
ln -sf /etc/nginx/sites-available/mitochondrial /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx

# 复制网站文件（如果存在）
if [ -d "/root/mitochondrial-dist" ]; then
    cp -r /root/mitochondrial-dist/* /var/www/mitochondrial/
    echo -e "${GREEN}✓ 网站文件已复制${NC}"
elif [ -d "$(dirname "$0")/dist" ]; then
    cp -r "$(dirname "$0")/dist/"* /var/www/mitochondrial/
    echo -e "${GREEN}✓ 网站文件已复制${NC}"
else
    echo -e "${YELLOW}⚠ 请手动复制网站文件到 /var/www/mitochondrial/${NC}"
fi

chown -R www-data:www-data /var/www/mitochondrial

# 检查服务状态
echo -e "\n${GREEN}========================================${NC}"
echo -e "${GREEN}  部署完成！${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${GREEN}✓ Nginx:       ${NC} $(systemctl is-active nginx)"
echo -e "${GREEN}✓ API 服务:    ${NC} $(systemctl is-active mitochondrial-api)"
echo ""
echo -e "${YELLOW}重要配置：${NC}"
echo "  - 网站目录:   /var/www/mitochondrial"
echo "  - API 服务:   http://127.0.0.1:3000"
echo "  - 数据库文件: /var/www/mitochondrial-api/data.db"
echo ""
echo -e "${YELLOW}管理命令：${NC}"
echo "  重启 API:    sudo systemctl restart mitochondrial-api"
echo "  查看日志:    sudo journalctl -u mitochondrial-api -f"
echo "  重载 Nginx:  sudo systemctl reload nginx"
echo ""
echo -e "${RED}请务必修改默认密码和 API_KEY！${NC}"
echo ""
