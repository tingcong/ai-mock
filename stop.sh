#!/bin/bash

# WebSocket Mock Platform - 停止脚本

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 配置变量
APP_NAME="websocket-mock"
INSTALL_DIR="/opt/$APP_NAME"
PID_FILE="$INSTALL_DIR/pid.txt"

print_info "停止 $APP_NAME 服务..."

# 检查 PID 文件
if [ -f "$PID_FILE" ]; then
    PID=$(cat "$PID_FILE")

    if ps -p "$PID" > /dev/null 2>&1; then
        print_info "正在停止服务 (PID: $PID)..."
        kill "$PID" 2>/dev/null || true

        # 等待进程退出
        for i in {1..10}; do
            if ! ps -p "$PID" > /dev/null 2>&1; then
                print_info "服务已停止"
                rm -f "$PID_FILE"
                exit 0
            fi
            sleep 1
        done

        # 如果还没退出，强制杀死
        print_warn "服务未响应，强制终止..."
        kill -9 "$PID" 2>/dev/null || true
        rm -f "$PID_FILE"
        print_info "服务已强制停止"
    else
        print_warn "服务未运行 (PID 文件存在但进程不存在)"
        rm -f "$PID_FILE"
    fi
else
    print_warn "未找到 PID 文件，尝试查找进程..."

    # 尝试通过进程名查找
    if pgrep -f "websocket-mock" > /dev/null 2>&1; then
        PIDS=$(pgrep -f "websocket-mock")
        print_info "找到进程: $PIDS"
        echo "$PIDS" | xargs kill 2>/dev/null || true
        sleep 2
        echo "$PIDS" | xargs kill -9 2>/dev/null || true
        print_info "服务已停止"
    else
        print_info "未找到运行的服务"
    fi
fi

print_info "停止完成"
