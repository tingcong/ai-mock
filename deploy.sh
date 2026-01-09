#!/bin/bash

# 停止旧服务（如果存在）
if [ -f "/opt/websocket-mock/pid.txt" ]; then
  PID=$(cat /opt/websocket-mock/pid.txt)
  if ps -p $PID > /dev/null; then
    kill $PID
    echo "Stopped old service with PID $PID"
  fi
fi

# 创建部署目录
mkdir -p /opt/websocket-mock

# 复制文件
cp -r backend/* /opt/websocket-mock/

# 设置权限
chmod +x /opt/websocket-mock/src/server.js
chmod +x /opt/websocket-mock/deploy.sh

# 启动服务
cd /opt/websocket-mock
node src/server.js > output.log 2>&1 &

# 保存PID
echo $! > pid.txt

echo "WebSocket Mock Platform deployed successfully!"
echo "Access at: http://$(hostname -I | awk '{print $1}'):3001"