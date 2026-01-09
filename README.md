# WebSocket Mock 平台

## 项目概述

WebSocket Mock 平台是一个用于模拟WebSocket服务的工具，支持配置WebSocket握手、消息收发、主动推送等功能，适用于前后端开发、测试和集成场景。

## 功能特性

- ✅ WebSocket握手模拟（支持成功和失败状态）
- ✅ 消息收发（客户端→服务器 / 服务器→客户端）
- ✅ 主动推送消息（延迟推送、定时推送）
- ✅ 消息匹配规则（文本、JSON、二进制）
- ✅ 多客户端并发支持
- ✅ 实时连接监控
- ✅ 消息日志记录
- ✅ 内置测试工具
- ✅ 可视化配置管理

## 技术栈

### 后端
- Node.js 18+
- Express.js - HTTP服务
- ws - WebSocket服务
- js-yaml - YAML配置解析
- winston - 日志系统
- uuid - ID生成

### 前端
- React 18+
- Ant Design 5+ - UI框架
- Zustand - 状态管理
- Axios - HTTP客户端
- Vite - 构建工具

## 项目结构

```
.
├── backend/            # 后端服务
│   ├── src/            # 后端源代码
│   │   ├── api/        # API路由
│   │   ├── config/     # 配置管理
│   │   ├── services/   # 业务服务
│   │   ├── logger.js   # 日志配置
│   │   └── server.js   # 主入口
│   ├── configs/        # 配置文件存储
│   └── package.json    # 后端依赖
├── frontend/           # 前端应用
│   ├── src/            # 前端源代码
│   │   ├── components/ # 通用组件
│   │   ├── pages/      # 页面组件
│   │   ├── stores/     # 状态管理
│   │   ├── services/   # API服务
│   │   └── main.jsx    # 主入口
│   └── package.json    # 前端依赖
└── README.md           # 项目说明
```

## 安装和运行

### 环境要求

- Node.js 18+
- npm 或 yarn

### 安装依赖

#### 后端依赖
```bash
cd backend
npm install
```

#### 前端依赖
```bash
cd frontend
npm install
```

### 运行服务

#### 运行后端服务
```bash
cd backend
npm start
```

后端服务将运行在 `http://localhost:3001`，WebSocket服务也将在此端口上提供。

#### 运行前端服务
```bash
cd frontend
npm run dev
```

前端服务将运行在 `http://localhost:5173`。

## 使用说明

### 1. 访问前端界面

打开浏览器，访问 `http://localhost:5173`，进入WebSocket Mock平台。

### 2. 创建WebSocket配置

1. 点击左侧菜单的「配置管理」
2. 点击「新建配置」按钮
3. 填写配置信息：
   - 配置名称：配置的名称
   - 配置描述：配置的描述
   - WebSocket路径：WebSocket服务的路径，如 `/chat`
   - 握手状态码：101表示成功，其他表示失败
4. 添加消息规则：
   - 选择匹配类型（文本、JSON、二进制）
   - 设置匹配条件
   - 设置响应内容
5. 添加主动推送消息（可选）：
   - 选择消息类型
   - 设置消息内容
   - 设置延迟或定时推送
6. 点击「保存配置」

### 3. 测试WebSocket连接

1. 点击左侧菜单的「测试工具」
2. 输入WebSocket URL，如 `ws://localhost:3001/chat`
3. 点击「连接」按钮
4. 发送消息测试
5. 查看消息日志

### 4. 监控连接和消息

1. 点击左侧菜单的「连接监控」，查看当前连接状态
2. 点击左侧菜单的「消息日志」，查看消息记录
3. 点击左侧菜单的「推送管理」，手动推送消息

## API接口

### 配置管理

| 方法 | 路径 | 功能 |
|------|------|------|
| GET | /api/configs | 获取所有配置 |
| GET | /api/configs/:id | 获取单个配置 |
| POST | /api/configs | 创建配置 |
| PUT | /api/configs/:id | 更新配置 |
| DELETE | /api/configs/:id | 删除配置 |
| POST | /api/configs/validate | 验证配置 |

### 连接监控

| 方法 | 路径 | 功能 |
|------|------|------|
| GET | /api/connections | 获取所有连接 |
| GET | /api/connections/:id | 获取单个连接 |
| DELETE | /api/connections/:id | 关闭连接 |

### 推送管理

| 方法 | 路径 | 功能 |
|------|------|------|
| POST | /api/push | 手动推送消息 |

## 配置示例

### 配置文件格式（YAML）

```yaml
id: "12345678-1234-1234-1234-123456789012"
name: "聊天服务"
description: "模拟聊天WebSocket服务"
path: "/chat"
handshake:
  status: 101
rules:
  - match:
      type: "text"
      contains: "hello"
    response:
      type: "text"
      data: "Hi, this is mock server"
  - match:
      type: "json"
      field: "action"
      equals: "subscribe"
    response:
      type: "json"
      data:
        status: "ok"
        subscribed: true
push_messages:
  - type: "json"
    data:
      msg: "Server broadcast message"
    delay: 2000
```

## 开发说明

### 后端开发

后端服务启动后，会监听3001端口，提供HTTP API和WebSocket服务。配置文件存储在 `backend/configs/` 目录下。

### 前端开发

前端使用Vite作为构建工具，开发模式下会自动热更新。生产构建使用 `npm run build` 命令。

## 部署

### 生产部署

1. 构建前端静态文件：
```bash
cd frontend
npm run build
```

2. 将构建后的静态文件部署到Web服务器（如Nginx、Apache）

3. 启动后端服务：
```bash
cd backend
npm start
```

### 环境变量

| 变量名 | 描述 | 默认值 |
|--------|------|--------|
| PORT | HTTP服务端口 | 3001 |
| LOG_LEVEL | 日志级别 | info |
| CONFIG_DIR | 配置文件存储目录 | ./configs |

## 日志

后端日志存储在 `backend/` 目录下：
- `error.log` - 错误日志
- `combined.log` - 所有日志

## 许可证

MIT
