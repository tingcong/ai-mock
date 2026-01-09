const WebSocket = require('ws');
const http = require('http');
const { v4: uuidv4 } = require('uuid');
const logger = require('../../logger');
const configManager = require('../../config/configManager');
const matcher = require('../matcher/matcher');

class WebSocketMockServer {
  constructor(httpServer) {
    this.wss = new WebSocket.Server({
      noServer: true,
      // 设置10分钟超时时间：pingInterval + pingTimeout = 600秒
      pingInterval: 300000, // 5分钟发送一次ping
      pingTimeout: 300000,   // 5分钟等待pong响应
    });
    
    this.connections = new Map();
    this.httpServer = httpServer;
    
    this.setupHandlers();
  }

  setupHandlers() {
    this.httpServer.on('upgrade', (req, socket, head) => {
      this.handleUpgrade(req, socket, head);
    });

    this.wss.on('connection', (ws, req, config) => {
      this.handleConnection(ws, req, config);
    });
  }

  handleUpgrade(req, socket, head) {
    const path = req.url;
    const config = configManager.getConfigByPath(path);

    if (!config) {
      logger.warn(`No config found for path: ${path}`);
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    const { handshake } = config;
    
    if (handshake.status !== 101) {
      logger.info(`Handshake failed for path ${path}, status: ${handshake.status}`);
      socket.write(`HTTP/1.1 ${handshake.status} \r\n\r\n`);
      socket.destroy();
      return;
    }

    this.wss.handleUpgrade(req, socket, head, (ws) => {
      this.wss.emit('connection', ws, req, config);
    });
  }

  handleConnection(ws, req, config) {
    const connectionId = uuidv4();
    const clientId = req.headers['sec-websocket-key'] || uuidv4();
    
    const connection = {
      id: connectionId,
      clientId,
      path: req.url,
      configId: config.id,
      status: 'connected',
      connectedAt: new Date().toISOString(),
      ws,
      messages: [],
      activeTimers: [] // 用于存储当前活跃的定时器，方便在发送新消息时中止之前的响应
    };

    this.connections.set(connectionId, connection);
    logger.info(`New connection: ${connectionId}, client: ${clientId}, path: ${req.url}`);

    this.setupConnectionHandlers(connection);
    this.schedulePushMessages(connection, config);
  }

  setupConnectionHandlers(connection) {
    const { ws, id: connectionId } = connection;

    ws.on('message', (message) => {
      this.handleMessage(connection, message);
    });

    ws.on('close', () => {
      this.handleClose(connection);
    });

    ws.on('error', (error) => {
      this.handleError(connection, error);
    });
  }

  handleMessage(connection, message) {
    const { id: connectionId, clientId, configId } = connection;
    const config = configManager.getConfig(configId);
    
    let messageType = 'text';
    let messageContent = message;

    try {
      let textContent = message;
      if (Buffer.isBuffer(message)) {
        // 尝试将Buffer转换为字符串，判断是否为文本消息
        try {
          textContent = message.toString('utf-8');
          // 检查是否为有效的UTF-8文本
          if (!Buffer.from(textContent, 'utf-8').equals(message)) {
            // 不是有效的UTF-8文本，处理为二进制
            messageType = 'binary';
            messageContent = message.toString('hex');
            return;
          }
        } catch {
          // 转换失败，处理为二进制
          messageType = 'binary';
          messageContent = message.toString('hex');
          return;
        }
      }
      
      // 检查是否为流式数据（以data:开头）
      if (typeof textContent === 'string' && textContent.startsWith('data:')) {
        messageType = 'stream';
        messageContent = textContent;
      } else {
        // 不是流式数据，进一步判断是JSON还是纯文本
        try {
          const parsed = JSON.parse(textContent);
          // 只有当JSON解析后是对象或数组时，才识别为JSON类型
          if (typeof parsed === 'object' && parsed !== null) {
            messageType = 'json';
            messageContent = parsed;
          } else {
            messageType = 'text';
            messageContent = textContent;
          }
        } catch {
          messageType = 'text';
          messageContent = textContent;
        }
      }

      const incomingMessage = {
        id: uuidv4(),
        connectionId,
        clientId,
        direction: 'incoming',
        type: messageType,
        content: messageContent,
        timestamp: new Date().toISOString()
      };

      connection.messages.push(incomingMessage);
      logger.info(`Incoming message: ${connectionId}, type: ${messageType}`);

      this.processMessage(connection, incomingMessage, config);
    } catch (error) {
      logger.error('Error handling message:', error);
    }
  }

  processMessage(connection, message, config) {
    const matchedRule = matcher.match(message, config.rules);
    
    if (matchedRule) {
      const { response, mutuallyExclusive } = matchedRule;
      const delay = response.delay || 0;
      
      // 如果是互斥规则，清除之前所有活跃的定时器，中止之前的响应
      if (mutuallyExclusive) {
        this.clearActiveTimers(connection);
      }

      const timer = setTimeout(() => {
        this.sendResponse(connection, response, matchedRule.id);
      }, delay);
      
      // 将新定时器添加到活跃定时器列表
      connection.activeTimers.push(timer);
    }
  }

  // 清除连接上所有活跃的定时器
  clearActiveTimers(connection) {
    if (connection.activeTimers && Array.isArray(connection.activeTimers)) {
      connection.activeTimers.forEach(timer => {
        clearTimeout(timer);
      });
      // 清空活跃定时器列表
      connection.activeTimers = [];
    }
  }

  sendResponse(connection, response, matchedRuleId) {
    // 确保connection是有效的对象
    if (!connection || typeof connection !== 'object') {
      logger.error('Invalid connection object in sendResponse');
      return;
    }
    
    // 安全解构连接对象
    const connectionId = connection.id || 'unknown';
    const clientId = connection.clientId || 'unknown';
    const ws = connection.ws;
    
    // 确保response是有效的对象
    if (!response || typeof response !== 'object') {
      logger.error('Invalid response object in sendResponse');
      return;
    }
    
    // 安全解构response对象
    const type = response.type || 'text';
    const data = response.data || '';
    
    let responseData = data;
    let streamMessages = [];
    
    if (type === 'json') {
      try {
        responseData = JSON.stringify(data);
      } catch (error) {
        logger.error('Failed to stringify JSON data in sendResponse:', error);
        responseData = data;
      }
    } else if (type === 'stream') {
      // 对于流式类型，处理为多条消息
      if (typeof data === 'string') {
        // 检查是否已经是完整的流式消息数组
        if (data.startsWith('[')) {
          try {
            // 如果是JSON数组，解析后逐条发送
            const messages = JSON.parse(data);
            // 将每条消息处理为流式格式
            streamMessages = messages.map(msg => {
              if (typeof msg === 'string') {
                return msg.startsWith('data:') ? msg : `data:${msg}`;
              } else {
                return `data:${JSON.stringify(msg)}`;
              }
            });
          } catch {
            // 如果不是有效的JSON数组，作为单条消息发送
            responseData = data.startsWith('data:') ? data : `data:${data}`;
          }
        } else if (data.includes('data:')) {
          // 如果是多条流式消息拼接，先按空格或换行符拆分，再处理每个部分
          // 先按空格拆分
          let parts = data.split(/\s+/);
          // 合并相邻的data:消息部分
          let mergedParts = [];
          let currentPart = '';
          
          for (const part of parts) {
            if (part.startsWith('data:')) {
              // 如果当前有累积的部分，先添加到结果中
              if (currentPart) {
                mergedParts.push(currentPart.trim());
              }
              // 开始新的data:消息
              currentPart = part;
            } else if (currentPart) {
              // 如果是data:消息的延续，添加空格和当前部分
              currentPart += ' ' + part;
            }
          }
          
          // 添加最后一个累积的部分
          if (currentPart) {
            mergedParts.push(currentPart.trim());
          }
          
          streamMessages = mergedParts.filter(line => line.trim());
        } else {
          // 单条流式消息
          responseData = `data:${data}`;
        }
      } else if (Array.isArray(data)) {
        // 如果是数组，将每条消息处理为流式格式
        streamMessages = data.map(msg => {
          if (typeof msg === 'string') {
            return msg.startsWith('data:') ? msg : `data:${msg}`;
          } else {
            return `data:${JSON.stringify(msg)}`;
          }
        });
      } else {
        // 单条非字符串流式消息
        responseData = `data:${JSON.stringify(data)}`;
      }
    } else if (type === 'file') {
      // 对于文件类型，将文本转换为Buffer
      try {
        // 尝试将十六进制字符串转换为Buffer
        if (typeof data === 'string' && /^[0-9a-fA-F]+$/.test(data)) {
          responseData = Buffer.from(data, 'hex');
        } else {
          // 否则直接将数据转换为Buffer
          responseData = Buffer.from(data);
        }
      } catch (error) {
        logger.error('Failed to convert data to file in sendResponse:', error);
        responseData = Buffer.from(String(data));
      }
    }

    // 确保ws存在且readyState为1（OPEN）
    if (ws && typeof ws === 'object' && ws.readyState === 1) {
      try {
        if (type === 'file' && Buffer.isBuffer(responseData)) {
          // 对于文件类型的消息，添加特殊标记以便前端识别
          ws.send(`__BINARY__:${responseData.toString('hex')}`);
          
          // 记录文件消息日志
          const outgoingMessage = {
            id: uuidv4(),
            connectionId,
            clientId,
            direction: 'outgoing',
            type,
            content: data,
            timestamp: new Date().toISOString(),
            matchedRuleId: matchedRuleId || null
          };
          
          // 确保connection.messages存在
          if (connection.messages && Array.isArray(connection.messages)) {
            connection.messages.push(outgoingMessage);
          }
          
          logger.info(`Outgoing message: ${connectionId}, type: ${type}`);
        } else if (type === 'stream' && streamMessages.length > 0) {
          // 对于流式类型的多条消息，逐条发送，每条消息之间使用配置的间隔
          const interval = response.interval || 100; // 默认100ms
          streamMessages.forEach((msg, index) => {
            // 为每条流式消息创建单独的日志条目
            const streamMessageLog = {
              id: uuidv4(),
              connectionId,
              clientId,
              direction: 'outgoing',
              type: 'stream',
              content: msg,
              timestamp: new Date(Date.now() + index * interval).toISOString(), // 预测发送时间
              matchedRuleId: matchedRuleId || null
            };
            
            // 确保connection.messages存在
            if (connection.messages && Array.isArray(connection.messages)) {
              connection.messages.push(streamMessageLog);
            }
            
            const timer = setTimeout(() => {
              if (ws.readyState === 1) {
                ws.send(msg);
                logger.info(`Sent stream message ${index + 1}/${streamMessages.length}: ${connectionId}`);
              }
            }, index * interval); // 每条消息间隔使用配置的时间
            
            // 将流式消息的定时器添加到活跃定时器列表
            connection.activeTimers.push(timer);
          });
          
          logger.info(`Outgoing stream messages: ${connectionId}, count: ${streamMessages.length}`);
        } else {
          // 单条消息，直接发送
          ws.send(responseData);
          
          // 记录单条消息日志
          const outgoingMessage = {
            id: uuidv4(),
            connectionId,
            clientId,
            direction: 'outgoing',
            type,
            content: data,
            timestamp: new Date().toISOString(),
            matchedRuleId: matchedRuleId || null
          };
          
          // 确保connection.messages存在
          if (connection.messages && Array.isArray(connection.messages)) {
            connection.messages.push(outgoingMessage);
          }
          
          logger.info(`Outgoing message: ${connectionId}, type: ${type}`);
        }
      } catch (error) {
        logger.error('Failed to send response message:', error);
      }
    }
  }

  schedulePushMessages(connection, config) {
    const { push_messages = [] } = config;
    
    push_messages.forEach((pushMsg, index) => {
      const delay = pushMsg.delay || 0;
      
      setTimeout(() => {
        this.sendPushMessage(connection, pushMsg);
        
        if (pushMsg.interval) {
          this.setupIntervalPush(connection, pushMsg);
        }
      }, delay);
    });
  }

  setupIntervalPush(connection, pushMsg) {
    const interval = setInterval(() => {
      if (connection.status === 'disconnected') {
        clearInterval(interval);
        return;
      }
      this.sendPushMessage(connection, pushMsg);
    }, pushMsg.interval);
  }

  sendPushMessage(connection, pushMsg) {
    // 确保connection是有效的对象
    if (!connection || typeof connection !== 'object') {
      logger.error('Invalid connection object in sendPushMessage');
      return;
    }
    
    // 安全解构连接对象
    const connectionId = connection.id || 'unknown';
    const clientId = connection.clientId || 'unknown';
    const ws = connection.ws;
    
    // 确保pushMsg是有效的对象
    if (!pushMsg || typeof pushMsg !== 'object') {
      logger.error('Invalid pushMsg object in sendPushMessage');
      return;
    }
    
    // 安全解构pushMsg对象
    const type = pushMsg.type || 'text';
    const data = pushMsg.data || '';
    
    let pushData = data;
    let streamMessages = [];
    
    if (type === 'json') {
      try {
        pushData = JSON.stringify(data);
      } catch (error) {
        logger.error('Failed to stringify JSON data:', error);
        pushData = data;
      }
    } else if (type === 'stream') {
      // 对于流式类型，处理为多条消息
      if (typeof data === 'string') {
        // 检查是否已经是完整的流式消息数组
        if (data.startsWith('[')) {
          try {
            // 如果是JSON数组，解析后逐条发送
            const messages = JSON.parse(data);
            // 将每条消息处理为流式格式
            streamMessages = messages.map(msg => {
              if (typeof msg === 'string') {
                return msg.startsWith('data:') ? msg : `data:${msg}`;
              } else {
                return `data:${JSON.stringify(msg)}`;
              }
            });
          } catch {
            // 如果不是有效的JSON数组，作为单条消息发送
            pushData = data.startsWith('data:') ? data : `data:${data}`;
          }
        } else if (data.includes('data:')) {
          // 如果是多条流式消息拼接，先按空格或换行符拆分，再处理每个部分
          // 先按空格拆分
          let parts = data.split(/\s+/);
          // 合并相邻的data:消息部分
          let mergedParts = [];
          let currentPart = '';
          
          for (const part of parts) {
            if (part.startsWith('data:')) {
              // 如果当前有累积的部分，先添加到结果中
              if (currentPart) {
                mergedParts.push(currentPart.trim());
              }
              // 开始新的data:消息
              currentPart = part;
            } else if (currentPart) {
              // 如果是data:消息的延续，添加空格和当前部分
              currentPart += ' ' + part;
            }
          }
          
          // 添加最后一个累积的部分
          if (currentPart) {
            mergedParts.push(currentPart.trim());
          }
          
          streamMessages = mergedParts.filter(line => line.trim());
        } else {
          // 单条流式消息
          pushData = `data:${data}`;
        }
      } else if (Array.isArray(data)) {
        // 如果是数组，将每条消息处理为流式格式
        streamMessages = data.map(msg => {
          if (typeof msg === 'string') {
            return msg.startsWith('data:') ? msg : `data:${msg}`;
          } else {
            return `data:${JSON.stringify(msg)}`;
          }
        });
      } else {
        // 单条非字符串流式消息
        pushData = `data:${JSON.stringify(data)}`;
      }
    } else if (type === 'file') {
      // 对于文件类型，将文本转换为Buffer
      try {
        // 尝试将十六进制字符串转换为Buffer
        if (typeof data === 'string' && /^[0-9a-fA-F]+$/.test(data)) {
          pushData = Buffer.from(data, 'hex');
        } else {
          // 否则直接将数据转换为Buffer
          pushData = Buffer.from(data);
        }
      } catch (error) {
        logger.error('Failed to convert data to file:', error);
        pushData = Buffer.from(String(data));
      }
    }

    // 确保ws存在且readyState为1（OPEN）
    if (ws && typeof ws === 'object' && ws.readyState === 1) {
      try {
        if (type === 'file' && Buffer.isBuffer(pushData)) {
          // 对于文件类型的消息，添加特殊标记以便前端识别
          ws.send(`__BINARY__:${pushData.toString('hex')}`);
          
          // 记录文件消息日志
          const pushMessage = {
            id: uuidv4(),
            connectionId,
            clientId,
            direction: 'push',
            type,
            content: data,
            timestamp: new Date().toISOString()
          };
          
          // 确保connection.messages存在
          if (connection.messages && Array.isArray(connection.messages)) {
            connection.messages.push(pushMessage);
          }
          
          logger.info(`Push message: ${connectionId}, type: ${type}`);
        } else if (type === 'stream' && streamMessages.length > 0) {
          // 对于流式类型的多条消息，逐条发送，每条消息之间使用配置的间隔
          const interval = pushMsg.streamInterval || 100; // 默认100ms
          streamMessages.forEach((msg, index) => {
            // 为每条流式消息创建单独的日志条目
            const streamMessageLog = {
              id: uuidv4(),
              connectionId,
              clientId,
              direction: 'push',
              type: 'stream',
              content: msg,
              timestamp: new Date(Date.now() + index * interval).toISOString(), // 预测发送时间
            };
            
            // 确保connection.messages存在
            if (connection.messages && Array.isArray(connection.messages)) {
              connection.messages.push(streamMessageLog);
            }
            
            setTimeout(() => {
              if (ws.readyState === 1) {
                ws.send(msg);
                logger.info(`Sent stream push message ${index + 1}/${streamMessages.length}: ${connectionId}`);
              }
            }, index * interval); // 每条消息间隔使用配置的时间
          });
          
          logger.info(`Push stream messages: ${connectionId}, count: ${streamMessages.length}`);
        } else {
          // 单条消息，直接发送
          ws.send(pushData);
          
          // 记录单条消息日志
          const pushMessage = {
            id: uuidv4(),
            connectionId,
            clientId,
            direction: 'push',
            type,
            content: data,
            timestamp: new Date().toISOString()
          };
          
          // 确保connection.messages存在
          if (connection.messages && Array.isArray(connection.messages)) {
            connection.messages.push(pushMessage);
          }
          
          logger.info(`Push message: ${connectionId}, type: ${type}`);
        }
      } catch (error) {
        logger.error('Failed to send push message:', error);
      }
    }
  }

  handleClose(connection) {
    const { id: connectionId, clientId } = connection;
    connection.status = 'disconnected';
    connection.disconnectedAt = new Date().toISOString();
    
    logger.info(`Connection closed: ${connectionId}, client: ${clientId}`);
    this.connections.delete(connectionId);
  }

  handleError(connection, error) {
    const { id: connectionId, clientId } = connection;
    logger.error(`Connection error: ${connectionId}, client: ${clientId}, error: ${error.message}`);
  }

  getConnections() {
    return Array.from(this.connections.values()).map(conn => ({
      id: conn.id,
      clientId: conn.clientId,
      path: conn.path,
      configId: conn.configId,
      status: conn.status,
      connectedAt: conn.connectedAt,
      disconnectedAt: conn.disconnectedAt
    }));
  }

  getConnection(id) {
    const conn = this.connections.get(id);
    if (!conn) return null;
    
    return {
      id: conn.id,
      clientId: conn.clientId,
      path: conn.path,
      configId: conn.configId,
      status: conn.status,
      connectedAt: conn.connectedAt,
      disconnectedAt: conn.disconnectedAt,
      messages: conn.messages
    };
  }

  closeConnection(id) {
    const conn = this.connections.get(id);
    if (conn) {
      conn.ws.close();
      return true;
    }
    return false;
  }
}

module.exports = WebSocketMockServer;
