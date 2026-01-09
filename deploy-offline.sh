#!/bin/bash

# WebSocket Mock Platform - 离线部署脚本
# 适用于无法联网的 CentOS 7 环境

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

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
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

print_info "开始离线部署 $APP_NAME..."
print_info "系统信息: $ARCH"

# 检测 Node.js
NODE_PATH=""
NODE_VERSION=""
NODE_MAJOR_VERSION=""

check_node() {
    if command -v node &> /dev/null; then
        NODE_PATH=$(command -v node)
        NODE_VERSION=$(node -v 2>/dev/null || echo "unknown")
        NODE_MAJOR_VERSION=$(echo $NODE_VERSION | cut -d'v' -f2 | cut -d'.' -f1)
        print_info "检测到 Node.js: $NODE_VERSION ($NODE_PATH)"
        return 0
    fi
    return 1
}

# 必须检测到 Node.js
if ! check_node; then
    print_error "系统中未检测到 Node.js，请先安装 Node.js 14+"
    print_error "离线安装 Node.js 方法："
    print_error "1. 从 https://nodejs.org/dist/v14.21.3/node-v14.21.3-linux-x64.tar.xz 下载离线包"
    print_error "2. 上传到服务器并解压：tar -xf node-v14.21.3-linux-x64.tar.xz"
    print_error "3. 移动到合适位置：mv node-v14.21.3-linux-x64 /usr/local/node"
    print_error "4. 添加到 PATH：export PATH=/usr/local/node/bin:$PATH"
    exit 1
fi

# 检查 Node.js 版本
if [ -n "$NODE_MAJOR_VERSION" ] && [ "$NODE_MAJOR_VERSION" -lt 14 ]; then
    print_error "Node.js 版本过低: $NODE_VERSION（需要 >= 14）"
    exit 1
fi

# 停止旧服务
stop_service() {
    if [ -f "$PID_FILE" ]; then
        OLD_PID=$(cat "$PID_FILE")
        if ps -p "$OLD_PID" > /dev/null 2>&1; then
            print_info "停止旧服务 (PID: $OLD_PID)..."
            kill "$OLD_PID"
            sleep 2
            # 强制杀死
            if ps -p "$OLD_PID" > /dev/null 2>&1; then
                kill -9 "$OLD_PID"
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

# 复制所有文件（包括 node_modules）
print_info "复制应用文件..."
cp -r backend/* "$INSTALL_DIR/"

# 恢复配置文件
if [ -d "$BACKUP_DIR/configs" ]; then
    print_info "恢复配置文件..."
    cp -r "$BACKUP_DIR/configs" "$INSTALL_DIR/"
fi

# 确保配置目录存在
mkdir -p "$INSTALL_DIR/configs"

# 确保 node_modules 存在
if [ ! -d "$INSTALL_DIR/node_modules" ] || [ "$(ls -A $INSTALL_DIR/node_modules 2>/dev/null)" = "" ]; then
    print_error "未找到 node_modules 目录，请确保部署包包含完整的依赖"
    print_error "离线包准备方法："
    print_error "1. 在有网络的环境中运行: cd backend && npm install --production"
    print_error "2. 将整个 backend 目录打包上传"
    exit 1
fi

# 运行兼容性修复脚本（强制）
print_info "强制运行兼容性修复..."

# 确保修复脚本存在
if [ -f "fix-compatibility.sh" ]; then
    cp fix-compatibility.sh "$INSTALL_DIR/"
    chmod +x "$INSTALL_DIR/fix-compatibility.sh"
    cd "$INSTALL_DIR"
    
    # 运行修复脚本，即使修复失败也继续
    ./fix-compatibility.sh || {
        print_warn "兼容性修复脚本执行出现问题，但仍将继续部署"
    }
else
    print_warn "未找到兼容性修复脚本，创建简化版修复脚本..."
    # 创建简化版修复脚本
    cat > "$INSTALL_DIR/fix-compatibility.sh" << 'EOF'
#!/bin/bash

# 简化版兼容性修复脚本
echo "开始修复 ||= 语法..."

grep -r "||=" --include="*.js" --include="*.cjs" . | while read line; do
    file=$(echo "$line" | cut -d: -f1)
    echo "修复文件: $file"
    
    # 简单替换 ||= 语法
    sed -i 's/\([a-zA-Z0-9_\[\]().]*\)\s*\|\|=\s*\([^;]*\);/\1 = \1 || \2;/g' "$file"
    sed -i 's/\(([^)]*)\s*\|\|=\s*\([^)]*\)\)\[\([^\]]*\)\]\s*=\s*\([^;]*\);/\1 = \1 || \2; \1[\3] = \4;/g' "$file"
done

echo "修复完成！"
EOF
    chmod +x "$INSTALL_DIR/fix-compatibility.sh"
    ./fix-compatibility.sh
fi

# 额外的手动修复提示
print_info "正在检查关键依赖的兼容性..."
if [ -d "$INSTALL_DIR/node_modules/@so-ric/colorspace" ]; then
    print_warn "检测到可能不兼容的 @so-ric/colorspace，正在执行额外修复..."
    # 手动修复已知的不兼容文件
    if [ -f "$INSTALL_DIR/node_modules/@so-ric/colorspace/dist/index.cjs.js" ]; then
        print_info "修复 @so-ric/colorspace/dist/index.cjs.js"
        sed -i 's/(limiters\[m\] ||= \[\])\[channel\] = modifier;/limiters[m] = limiters[m] || []; limiters[m][channel] = modifier;/g' "$INSTALL_DIR/node_modules/@so-ric/colorspace/dist/index.cjs.js"
    fi
fi

# 验证修复结果
print_info "验证修复结果..."
REMAINING=$(grep -r "||=" --include="*.js" --include="*.cjs" "$INSTALL_DIR/node_modules/@so-ric/colorspace" 2>/dev/null || echo "")
if [ -n "$REMAINING" ]; then
    print_warn "@so-ric/colorspace 仍存在不兼容语法，正在尝试删除该依赖..."
    # 删除有问题的依赖
    if [ -d "$INSTALL_DIR/node_modules/@so-ric" ]; then
        rm -rf "$INSTALL_DIR/node_modules/@so-ric"
        print_info "已删除 @so-ric 目录"
    fi
    if [ -d "$INSTALL_DIR/node_modules/@dabh" ]; then
        rm -rf "$INSTALL_DIR/node_modules/@dabh"
        print_info "已删除 @dabh 目录"
    fi
    print_warn "已删除可能导致问题的依赖，服务仍可能正常运行"
fi

# 获取服务器 IP
SERVER_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "localhost")

# 设置权限
print_info "设置文件权限..."
chmod +x "$INSTALL_DIR/src/server.js"
chmod +x "$INSTALL_DIR/deploy-offline.sh" 2>/dev/null || true
chmod +x "$INSTALL_DIR/stop.sh" 2>/dev/null || true
chmod -R 755 "$INSTALL_DIR/node_modules/"

# 启动服务
print_info "启动服务..."
cd "$INSTALL_DIR"

# 创建启动环境变量
export PORT=3001

# 启动进程
"$NODE_PATH" src/server.js > "$LOG_FILE" 2>&1 &
NEW_PID=$!

# 保存 PID
echo "$NEW_PID" > "$PID_FILE"

# 等待服务启动
sleep 3

# 检查服务是否启动成功
if ps -p "$NEW_PID" > /dev/null 2>&1; then
    print_success "服务启动成功!"
    print_success "==================================="
    print_success "访问地址: http://$SERVER_IP:3001"
    print_success "API 地址: http://$SERVER_IP:3001/api"
    print_success "WebSocket: ws://$SERVER_IP:3001"
    print_success "日志文件: $LOG_FILE"
    print_success "PID 文件: $PID_FILE"
    print_success "==================================="
    print_success ""
    print_success "常用命令:"
    print_success "  查看日志: tail -f $LOG_FILE"
    print_success "  停止服务: ./stop.sh"
    print_success "  重启服务: ./stop.sh && sleep 2 && ./deploy-offline.sh"
else
    print_error "服务启动失败，请查看日志: $LOG_FILE"
    exit 1
fi

print_success "离线部署完成!"
