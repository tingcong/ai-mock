# WebSocket Mock Platform - CentOS 7 部署指南

## 环境要求

- 操作系统: CentOS 7 x86_64
- 架构: x86_64
- glibc: >= 2.17
- 磁盘空间: 至少 200MB

## 部署方式

### 方式一：一键自动部署（推荐）

如果服务器已安装 Node.js 14+：

```bash
# 1. 上传整个项目目录到服务器
scp -r /path/to/mockwebsocket user@server:/tmp/

# 2. SSH 登录服务器
ssh user@server

# 3. 执行部署脚本
cd /tmp/mockwebsocket
chmod +x deploy-centos7.sh stop.sh
./deploy-centos7.sh
```

如果服务器没有安装 Node.js，脚本会自动下载预编译版本。

### 方式二：手动部署

```bash
# 1. 上传文件
scp -r backend user@server:/opt/websocket-mock
scp deploy-centos7.sh user@server:/opt/websocket-mock/
scp stop.sh user@server:/opt/websocket-mock/

# 2. SSH 登录服务器
ssh user@server

# 3. 安装 Node.js（如果未安装）
# 参考: https://github.com/nodesource/distributions

# 4. 安装依赖并启动
cd /opt/websocket-mock
chmod +x src/server.js
npm install --production
npm start
```

## 目录结构

部署后的目录结构：

```
/opt/websocket-mock/
├── src/
│   ├── server.js          # 主入口文件
│   ├── api/               # API 路由
│   ├── config/            # 配置管理
│   └── services/          # 业务服务
├── public/                # 前端静态文件
├── configs/               # 配置文件目录
├── node_modules/          # npm 依赖
├── package.json           # 项目配置
├── node/                  # Node.js 运行时（自动下载）
├── pid.txt                # 进程 PID
├── output.log             # 服务日志
└── node_modules/          # npm 依赖
```

## 常用命令

### 启动服务

```bash
cd /opt/websocket-mock
./deploy-centos7.sh
```

### 停止服务

```bash
cd /opt/websocket-mock
./stop.sh
```

### 查看日志

```bash
tail -f /opt/websocket-mock/output.log
```

### 重启服务

```bash
./stop.sh
sleep 2
./deploy-centos7.sh
```

## 访问地址

- Web 界面: http://服务器IP:3001
- API 接口: http://服务器IP:3001/api
- WebSocket: ws://服务器IP:3001

## 配置管理

配置文件位于 `/opt/websocket-mock/configs/` 目录，文件名格式为 `{config-id}.yaml`。

### 添加新配置

1. 通过 Web 界面添加配置
2. 或直接在 configs 目录添加 YAML 文件

### 修改配置

编辑 configs 目录下的 YAML 文件，保存后自动生效（无需重启服务）。

## 端口配置

默认使用 3001 端口。如需修改：

```bash
# 临时修改
export PORT=8080
./deploy-centos7.sh

# 永久修改
# 编辑 src/server.js 中的 PORT 变量
```

## 日志管理

- 服务日志: `/opt/websocket-mock/output.log`
- 错误日志: `/opt/websocket-mock/backend/error.log`
- 完整日志: `/opt/websocket-mock/backend/combined.log`

## 故障排查

### 服务无法启动

```bash
# 检查端口是否被占用
netstat -tlnp | grep 3001

# 查看错误日志
cat /opt/websocket-mock/output.log
```

### 端口被占用

```bash
# 查找占用端口的进程
lsof -i :3001

# 或修改端口
export PORT=3002
```

### Node.js 版本问题

如果遇到 Node.js 版本问题，请使用 Node.js 14+ 版本：

```bash
# 使用 nvm 安装
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 16
nvm use 16
```

### 权限问题

```bash
# 确保目录有读写权限
chmod -R 755 /opt/websocket-mock
```

## 更新部署

1. 备份配置目录
2. 上传新文件覆盖
3. 恢复配置文件
4. 重启服务

```bash
# 备份
cp -r /opt/websocket-mock/configs /tmp/configs_backup

# 上传新文件...

# 恢复配置
cp -r /tmp/configs_backup /opt/websocket-mock/configs

# 重启
cd /opt/websocket-mock
./stop.sh
sleep 2
./deploy-centos7.sh
```

## 卸载服务

```bash
# 停止服务
cd /opt/websocket-mock
./stop.sh

# 删除目录
rm -rf /opt/websocket-mock
```

## 技术支持

如遇到问题，请：

1. 查看日志文件
2. 检查配置文件语法
3. 确认 Node.js 版本
4. 确认端口未被占用
