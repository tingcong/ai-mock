# 迁移指南：从 Node.js 后端到 FastAPI 后端

本文档说明如何将 WebSocket Mock Server 从 Node.js + Express 后端迁移到 FastAPI 后端。

## 概述

新的 FastAPI 后端位于 `backend-fastapi/` 目录，完全实现了原有 Node.js 后端的所有功能。

### 主要变化

1. **后端语言**：从 JavaScript (Node.js) 迁移到 Python (FastAPI)
2. **前端无需修改**：前端代码保持不变，API 接口完全兼容
3. **配置文件**：继续使用 YAML 格式，无需修改
4. **端口**：默认端口保持 3001
5. **功能增强**：更好的类型安全和自动 API 文档

## 技术栈对比

| 功能 | Node.js 后端 | FastAPI 后端 |
|------|-------------|-------------|
| Web 框架 | Express.js | FastAPI |
| WebSocket | ws | websockets |
| 配置解析 | js-yaml | PyYAML |
| 日志 | Winston | Python logging |
| 运行时 | Node.js 18+ | Python 3.8+ |

## 迁移步骤

### 1. 安装 Python 环境

确保系统已安装 Python 3.8 或更高版本：

```bash
python3 --version
```

### 2. 切换到 FastAPI 后端目录

```bash
cd backend-fastapi
```

### 3. 创建虚拟环境

```bash
python3 -m venv venv
source venv/bin/activate  # Linux/Mac
# 或
venv\Scripts\activate     # Windows
```

### 4. 安装依赖

```bash
pip install -r requirements.txt
```

### 5. 复制配置文件（如果需要）

配置文件已自动复制。如有新配置，可手动复制：

```bash
cp -r ../backend/configs/* ./configs/
```

### 6. 停止 Node.js 后端

如果 Node.js 后端正在运行，先停止它：

```bash
# 找到进程
ps aux | grep "node.*server.js"

# 停止进程
kill <PID>
```

### 7. 启动 FastAPI 后端

```bash
# 使用启动脚本
./start.sh

# 或直接使用 uvicorn
python -m uvicorn src.main:app --host 0.0.0.0 --port 3001 --reload
```

### 8. 验证服务

访问以下地址验证服务是否正常：

- **API 根路径**: http://localhost:3001/
- **API 文档**: http://localhost:3001/docs
- **配置列表**: http://localhost:3001/api/configs

### 9. 测试前端

前端无需修改，直接访问前端应用测试所有功能：

```bash
cd frontend
npm run dev
```

访问 http://localhost:5173 测试以下功能：

- ✅ 配置列表
- ✅ 配置编辑
- ✅ 连接监控
- ✅ 消息日志
- ✅ 推送管理
- ✅ WebSocket 测试工具

## API 兼容性

所有 API 端点保持完全兼容：

### 配置管理 API

```
GET    /api/configs              ✅ 兼容
GET    /api/configs/:id          ✅ 兼容
POST   /api/configs              ✅ 兼容
PUT    /api/configs/:id          ✅ 兼容
DELETE /api/configs/:id          ✅ 兼容
POST   /api/configs/validate     ✅ 兼容
```

### 连接监控 API

```
GET    /api/connections          ✅ 兼容
GET    /api/connections/:id      ✅ 兼容
DELETE /api/connections/:id      ✅ 兼容
```

### 推送管理 API

```
POST   /api/push                 ✅ 兼容
```

### WebSocket

```
WS     /{path}                   ✅ 兼容
```

## 数据格式兼容性

### 配置文件格式

YAML 配置文件格式保持不变：

```yaml
id: "uuid"
name: "配置名称"
description: "配置描述"
path: "/websocket-path"
pathType: "exact"
handshake:
  status: 101
rules:
  - match:
      type: "json"
      field: "action"
      equals: "subscribe"
    response:
      type: "json"
      data: {"status": "ok"}
      delay: 0
      interval: 100
push_messages:
  - type: "json"
    data: {"msg": "broadcast"}
    delay: 2000
    interval: 5000
createdAt: "2024-01-01T00:00:00.000Z"
updatedAt: "2024-01-01T00:00:00.000Z"
```

### 消息格式

所有消息格式（JSON、文本、流式、二进制）保持不变。

### 响应格式

API 响应格式保持不变。

## 性能对比

FastAPI 后端相比 Node.js 后端的优势：

1. **更高的性能**：基于 ASGI 的异步处理
2. **更好的类型安全**：Python 类型提示
3. **自动 API 文档**：Swagger UI 和 ReDoc
4. **更简洁的代码**：Python 语法更简洁
5. **更好的错误处理**：FastAPI 的自动验证

## 日志系统

日志系统功能保持一致：

- **combined.log** - 所有日志
- **error.log** - 错误日志

日志格式略有不同，但包含相同的信息。

## 环境变量

支持的环境变量：

```bash
PORT=3001              # 服务器端口
LOG_LEVEL=INFO         # 日志级别
CONFIG_DIR=./configs   # 配置目录
```

## 部署

### 开发环境

```bash
python -m uvicorn src.main:app --host 0.0.0.0 --port 3001 --reload
```

### 生产环境

```bash
python -m uvicorn src.main:app --host 0.0.0.0 --port 3001 --workers 4
```

### Docker 部署

创建 `Dockerfile`：

```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 3001

CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "3001"]
```

构建和运行：

```bash
docker build -t websocket-mock-server .
docker run -p 3001:3001 -v $(pwd)/configs:/app/configs websocket-mock-server
```

## 回滚方案

如需回滚到 Node.js 后端：

1. 停止 FastAPI 后端
2. 启动 Node.js 后端：
   ```bash
   cd backend
   npm install
   npm start
   ```
3. 前端无需修改

## 常见问题

### Q: 前端需要修改吗？

A: 不需要。API 端点和数据格式完全兼容。

### Q: 配置文件需要转换吗？

A: 不需要。继续使用相同的 YAML 格式。

### Q: 性能会有影响吗？

A: FastAPI 性能通常更好，基于 ASGI 的异步处理更高效。

### Q: 如何查看 API 文档？

A: 访问 http://localhost:3001/docs

### Q: 支持哪些 Python 版本？

A: Python 3.8 或更高版本。

## 技术支持

如有问题，请查看：

1. **FastAPI 后端 README**: `backend-fastapi/README.md`
2. **API 文档**: http://localhost:3001/docs
3. **日志文件**: `backend-fastapi/logs/`

## 总结

FastAPI 后端提供了与 Node.js 后端完全兼容的功能，同时带来了更好的性能、类型安全和开发体验。迁移过程简单，前端无需任何修改。
