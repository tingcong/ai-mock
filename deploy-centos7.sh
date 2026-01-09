#!/bin/bash

# WebSocket Mock Platform - CentOS 7 一键部署脚本
# 支持在没有安装 Node.js 的 CentOS 7 上运行

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 打印函数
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
BACKUP_DIR="/opt/${APP_NAME}_backup_$(date +%Y%m%d%H%M%S)"
PID_FILE="$INSTALL_DIR/pid.txt"
LOG_FILE="$INSTALL_DIR/output.log"

# 检查是否为 root 用户
if [ "$EUID" -ne 0 ]; then
    print_warn "建议使用 root 用户运行，或者使用 sudo"
fi

# 检测系统架构
ARCH=$(uname -m)
if [ "$ARCH" != "x86_64" ]; then
    print_error "仅支持 x86_64 架构，当前架构: $ARCH"
    exit 1
fi

# 检测 glibc 版本
GLIBC_VERSION=$(ldd --version | head -n1 | grep -oP '\d+\.\d+' | head -n1)
REQUIRED_VERSION="2.17"

if [ "$(printf '%s\n' "$REQUIRED_VERSION" "$GLIBC_VERSION" | sort -V | head -n1)" != "$REQUIRED_VERSION" ]; then
    print_warn "glibc 版本可能过低: $GLIBC_VERSION（需要 >= $REQUIRED_VERSION）"
fi

print_info "开始部署 $APP_NAME..."
print_info "系统信息: $ARCH, glibc $GLIBC_VERSION"

# 检测 Node.js
NODE_PATH=""
NODE_VERSION=""
NODE_MAJOR_VERSION=""
NPM_PATH=""

check_node() {
    if command -v node &> /dev/null; then
        NODE_PATH=$(command -v node)
        NODE_VERSION=$(node -v 2>/dev/null || echo "unknown")
        NODE_MAJOR_VERSION=$(echo $NODE_VERSION | cut -d'v' -f2 | cut -d'.' -f1)
        print_info "检测到 Node.js: $NODE_VERSION ($NODE_PATH)"
        
        # 检测 npm 路径
        if command -v npm &> /dev/null; then
            NPM_PATH=$(command -v npm)
        else
            # 尝试使用 NODE_PATH 所在目录的 npm
            NPM_PATH="$(dirname "$NODE_PATH")/npm"
            if [ ! -x "$NPM_PATH" ]; then
                print_warn "无法找到 npm 命令"
                NPM_PATH=""
            fi
        fi
        if [ -n "$NPM_PATH" ]; then
            print_info "检测到 npm: $NPM_PATH"
        fi
        return 0
    fi
    return 1
}

# 如果系统没有 Node.js，下载预编译版本
if ! check_node; then
    print_warn "系统中未检测到 Node.js，将下载预编译版本..."

    NODE_VERSION_DOWNLOAD="16.20.2"  # 与 CentOS 7 兼容的版本
    NODE_FILE_NAME="node-v${NODE_VERSION_DOWNLOAD}-linux-x64"
    NODE_DOWNLOAD_URL="https://nodejs.org/dist/v${NODE_VERSION_DOWNLOAD}/${NODE_FILE_NAME}.tar.xz"

    # 下载 Node.js
    print_info "下载 Node.js ${NODE_VERSION_DOWNLOAD}..."
    if command -v wget &> /dev/null; then
        wget -q --show-progress "$NODE_DOWNLOAD_URL" -O "/tmp/${NODE_FILE_NAME}.tar.xz"
    elif command -v curl &> /dev/null; then
        curl -L "$NODE_DOWNLOAD_URL" -o "/tmp/${NODE_FILE_NAME}.tar.xz"
    else
        print_error "需要 wget 或 curl 来下载文件"
        exit 1
    fi

    # 解压 Node.js
    print_info "解压 Node.js..."
    mkdir -p "$INSTALL_DIR/node"
    tar -xf "/tmp/${NODE_FILE_NAME}.tar.xz" -C "$INSTALL_DIR/node" --strip-components=1

    # 设置权限
    chmod +x "$INSTALL_DIR/node/bin/node"
    chmod +x "$INSTALL_DIR/node/bin/npm"
    chmod +x "$INSTALL_DIR/node/bin/npx"

    NODE_PATH="$INSTALL_DIR/node/bin/node"
    NODE_VERSION=$("$NODE_PATH" -v)
    NODE_MAJOR_VERSION="16"
    NPM_PATH="$INSTALL_DIR/node/bin/npm"

    print_info "Node.js 安装完成: $NODE_VERSION"
    print_info "Node.js 路径: $NODE_PATH"
    print_info "npm 路径: $NPM_PATH"

    # 清理下载文件
    rm -f "/tmp/${NODE_FILE_NAME}.tar.xz"
fi

# 检查 Node.js 版本
if [ -n "$NODE_MAJOR_VERSION" ] && [ "$NODE_MAJOR_VERSION" -lt 14 ]; then
    print_error "Node.js 版本过低: $NODE_VERSION（需要 >= 14）"
    print_info "脚本将尝试下载兼容版本..."
fi

# 停止旧服务
stop_service() {
    if [ -f "$PID_FILE" ]; then
        OLD_PID=$(cat "$PID_FILE")
        if ps -p "$OLD_PID" > /dev/null 2>&1; then
            print_info "停止旧服务 (PID: $OLD_PID)..."
            kill "$OLD_PID" 2>/dev/null || true
            sleep 2
            # 强制杀死
            if ps -p "$OLD_PID" > /dev/null 2>&1; then
                kill -9 "$OLD_PID" 2>/dev/null || true
            fi
        fi
        rm -f "$PID_FILE"
    fi

    # 检查是否还有其他实例运行
    if pgrep -f "websocket-mock" > /dev/null 2>&1; then
        print_warn "发现其他运行实例，正在停止..."
        pkill -f "websocket-mock" 2>/dev/null || true
        sleep 2
    fi
}

# 备份配置文件
backup_configs() {
    if [ -d "$INSTALL_DIR/configs" ] && [ "$(ls -A $INSTALL_DIR/configs 2>/dev/null)" ]; then
        if [ ! -d "$BACKUP_DIR" ]; then
            print_info "备份配置文件到 $BACKUP_DIR..."
            mkdir -p "$BACKUP_DIR"
            cp -r "$INSTALL_DIR/configs" "$BACKUP_DIR/"
        fi
    fi
}

# 停止服务
stop_service

# 备份配置
backup_configs

# 创建安装目录
print_info "创建安装目录: $INSTALL_DIR"
mkdir -p "$INSTALL_DIR"

# 复制应用文件
print_info "复制应用文件..."
cp -r backend/* "$INSTALL_DIR/"

# 恢复配置文件
if [ -d "$BACKUP_DIR/configs" ]; then
    print_info "恢复配置文件..."
    cp -r "$BACKUP_DIR/configs" "$INSTALL_DIR/"
fi

# 设置权限
chmod +x "$INSTALL_DIR/src/server.js"
chmod +x "$INSTALL_DIR/deploy.sh" 2>/dev/null || true
chmod +x "$INSTALL_DIR/stop.sh" 2>/dev/null || true

# 确保配置目录存在
mkdir -p "$INSTALL_DIR/configs"

# 安装依赖（如果需要）
print_info "检查依赖..."
if [ ! -d "$INSTALL_DIR/node_modules" ] || [ "$(ls -A $INSTALL_DIR/node_modules 2>/dev/null)" = "" ]; then
    print_info "安装 npm 依赖..."
    cd "$INSTALL_DIR"
    "$NODE_PATH" -e "console.log('Node.js works')" 2>/dev/null || {
        print_error "Node.js 无法正常工作"
        exit 1
    }

    if [ -f "package.json" ]; then
        print_info "使用兼容 Node.js v14 的方式安装依赖..."
        # 直接使用 npm 命令
        npm install --production --no-audit --no-fund --legacy-peer-deps 2>&1 | tail -10
    fi
fi

# 修复依赖兼容性
print_info "修复依赖兼容性..."
if [ -d "$INSTALL_DIR/node_modules/@so-ric/colorspace" ]; then
    print_warn "检测到可能不兼容的 @so-ric/colorspace，正在修复..."
    # 检查是否存在不兼容语法
    if grep -r "||=" "$INSTALL_DIR/node_modules/@so-ric/colorspace" > /dev/null 2>&1; then
        # 移除有问题的包
        cd "$INSTALL_DIR" || exit 1
        npm uninstall @so-ric/colorspace
        npm install @so-ric/colorspace@1.1.1
    fi
fi

# 修复 winston 依赖
if [ -d "$INSTALL_DIR/node_modules/@dabh/diagnostics" ]; then
    print_warn "检测到可能不兼容的 @dabh/diagnostics，正在修复..."
    # 移除有问题的包
    cd "$INSTALL_DIR" || exit 1
    npm uninstall @dabh/diagnostics
    npm install @dabh/diagnostics@2.0.0
fi

# 运行兼容性修复脚本
if [ -f "$INSTALL_DIR/../fix-compatibility.sh" ]; then
    print_info "运行兼容性修复脚本..."
    cp "$INSTALL_DIR/../fix-compatibility.sh" "$INSTALL_DIR/"
    chmod +x "$INSTALL_DIR/fix-compatibility.sh"
    cd "$INSTALL_DIR"
    ./fix-compatibility.sh
else
    print_warn "未找到兼容性修复脚本，跳过该步骤"
fi

# 获取服务器 IP
SERVER_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "localhost")

# 启动服务
print_info "启动服务..."
cd "$INSTALL_DIR"

# 创建启动环境变量
export PORT=3001
export NODE_PATH="$NODE_PATH"

# 启动进程
"$NODE_PATH" src/server.js > "$LOG_FILE" 2>&1 &
NEW_PID=$!

# 保存 PID
echo "$NEW_PID" > "$PID_FILE"

# 等待服务启动
sleep 3

# 检查服务是否启动成功
if ps -p "$NEW_PID" > /dev/null 2>&1; then
    print_info "服务启动成功!"
    print_info "==================================="
    print_info "访问地址: http://$SERVER_IP:3001"
    print_info "API 地址: http://$SERVER_IP:3001/api"
    print_info "WebSocket: ws://$SERVER_IP:3001"
    print_info "日志文件: $LOG_FILE"
    print_info "PID 文件: $PID_FILE"
    print_info "==================================="
    print_info ""
    print_info "常用命令:"
    print_info "  查看日志: tail -f $LOG_FILE"
    print_info "  停止服务: kill \$(cat $PID_FILE)"
    print_info "  重启服务: $INSTALL_DIR/deploy.sh"
else
    print_error "服务启动失败，请查看日志: $LOG_FILE"
    exit 1
fi

print_info "部署完成!"
