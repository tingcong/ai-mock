#!/bin/bash

# WebSocket Mock Server - FastAPI Backend Start Script

echo "Starting WebSocket Mock Server (FastAPI)..."

# 检查Python版本
python3 --version

# 安装依赖（如果需要）
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# 激活虚拟环境
source venv/bin/activate

# 安装依赖
echo "Installing dependencies..."
pip install -r requirements.txt

# 启动服务器
echo "Starting server..."
python -m uvicorn src.main:app --host 0.0.0.0 --port ${PORT:-3001} --reload
