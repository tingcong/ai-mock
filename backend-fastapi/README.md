# WebSocket Mock Server - FastAPI Backend

这是 WebSocket Mock Server 的 FastAPI 后端实现，完全替代了原来的 Node.js + Express 后端。

## 功能特性

- ✅ 完整的前后端分离架构
- ✅ RESTful API（配置管理、连接监控、消息推送）
- ✅ WebSocket 服务器
- ✅ 消息匹配引擎
- ✅ YAML 配置文件管理
- ✅ 流式消息支持
- ✅ 定时推送消息
- ✅ 互斥规则支持
- ✅ 完整的日志系统

## 技术栈

- **FastAPI** - 现代化的 Python Web 框架
- **Uvicorn** - ASGI 服务器
- **WebSockets** - WebSocket 协议支持
- **PyYAML** - YAML 配置文件解析

## 项目结构

```
backend-fastapi/
├── src/
│   ├── main.py                          # 主应用入口
│   ├── logger.py                        # 日志系统
│   ├── api/
│   │   └── routes.py                    # REST API 路由
│   ├── config/
│   │   └── config_manager.py            # 配置管理器
│   └── services/
│       ├── websocket/
│       │   └── websocket_server.py      # WebSocket 服务器
│       └── matcher/
│           └── matcher.py               # 消息匹配引擎
├── configs/                             # 配置文件目录
├── logs/                                # 日志文件目录
├── requirements.txt                     # Python 依赖
├── start.sh                             # 启动脚本
└── README.md                            # 本文件
```

## 安装

### 1. 创建虚拟环境

```bash
python3 -m venv venv
source venv/bin/activate  # Linux/Mac
# 或
venv\Scripts\activate     # Windows
```

### 2. 安装依赖

```bash
pip install -r requirements.txt
```

## 运行

### 开发模式

```bash
# 使用启动脚本
./start.sh

# 或直接使用 uvicorn
python -m uvicorn src.main:app --host 0.0.0.0 --port 3001 --reload
```

### 生产模式

```bash
python -m uvicorn src.main:app --host 0.0.0.0 --port 3001
```

## API 文档

服务器启动后，访问以下地址查看自动生成的 API 文档：

- Swagger UI: http://localhost:3001/docs
- ReDoc: http://localhost:3001/redoc

## API 端点

### 配置管理

- `GET /api/configs` - 获取所有配置
- `GET /api/configs/{id}` - 获取单个配置
- `POST /api/configs` - 创建配置
- `PUT /api/configs/{id}` - 更新配置
- `DELETE /api/configs/{id}` - 删除配置
- `POST /api/configs/validate` - 验证配置

### 连接监控

- `GET /api/connections` - 获取所有连接
- `GET /api/connections/{id}` - 获取连接详情
- `DELETE /api/connections/{id}` - 关闭连接

### 推送管理

- `POST /api/push` - 推送消息到客户端

### WebSocket

- `WS /{path}` - WebSocket 连接端点（根据配置的 path）

## 环境变量

- `PORT` - 服务器端口（默认：3001）
- `LOG_LEVEL` - 日志级别（默认：INFO）
- `CONFIG_DIR` - 配置文件目录（默认：./configs）

## 与 Node.js 版本的兼容性

这个 FastAPI 版本完全兼容原来的 Node.js 版本：

1. ✅ API 端点保持一致
2. ✅ 数据格式保持一致
3. ✅ WebSocket 协议保持一致
4. ✅ 配置文件格式保持一致（YAML）
5. ✅ 前端无需修改，可直接使用

## 日志

日志文件位于 `logs/` 目录：

- `combined.log` - 所有日志
- `error.log` - 错误日志

## 迁移说明

从 Node.js 后端迁移到 FastAPI 后端：

1. 停止 Node.js 后端服务
2. 将现有的 `configs/` 目录复制到 FastAPI 后端目录
3. 启动 FastAPI 后端服务
4. 前端配置无需更改（端口保持 3001）

## 开发

### 代码格式化

```bash
pip install black
black src/
```

### 类型检查

```bash
pip install mypy
mypy src/
```

## 许可证

MIT
