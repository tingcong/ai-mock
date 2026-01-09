const express = require('express');
const http = require('http');
const path = require('path');
const logger = require('./logger');
const WebSocketMockServer = require('./services/websocket/websocketServer');
const apiRoutes = require('./api/routes');

const PORT = process.env.PORT || 3001;

const app = express();
const httpServer = http.createServer(app);

const wsServer = new WebSocketMockServer(httpServer);

// 添加跨域支持
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
    return;
  }
  next();
});

// 增加请求体大小限制到10mb，解决PayloadTooLargeError
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/api', apiRoutes(wsServer));

// 提供前端静态文件服务
app.use(express.static(path.join(__dirname, '../public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// 处理单页应用路由
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

httpServer.listen(PORT, () => {
  logger.info(`Server is running on port ${PORT}`);
  logger.info(`WebSocket Mock Server ready`);
  logger.info(`API available at http://localhost:${PORT}/api`);
});

process.on('SIGINT', () => {
  logger.info('Shutting down server...');
  httpServer.close(() => {
    logger.info('Server stopped');
    process.exit(0);
  });
});
