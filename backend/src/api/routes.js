const express = require('express');
const configManager = require('../config/configManager');

const router = express.Router();

module.exports = (wsServer) => {
  // 配置管理API
  router.get('/configs', (req, res) => {
    const configs = configManager.getAllConfigs();
    res.json(configs);
  });

  router.get('/configs/:id', (req, res) => {
    const { id } = req.params;
    const config = configManager.getConfig(id);
    if (config) {
      res.json(config);
    } else {
      res.status(404).json({ error: 'Config not found' });
    }
  });

  router.post('/configs', (req, res) => {
    try {
      const config = req.body;
      const savedConfig = configManager.saveConfig(config);
      res.status(201).json(savedConfig);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  router.put('/configs/:id', (req, res) => {
    try {
      const { id } = req.params;
      const config = req.body;
      config.id = id;
      const updatedConfig = configManager.saveConfig(config);
      res.json(updatedConfig);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete('/configs/:id', (req, res) => {
    try {
      const { id } = req.params;
      configManager.deleteConfig(id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/configs/validate', (req, res) => {
    try {
      const config = req.body;
      const validation = configManager.validateConfig(config);
      res.json(validation);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // 连接监控API
  router.get('/connections', (req, res) => {
    const connections = wsServer.getConnections();
    res.json(connections);
  });

  router.get('/connections/:id', (req, res) => {
    const { id } = req.params;
    const connection = wsServer.getConnection(id);
    if (connection) {
      res.json(connection);
    } else {
      res.status(404).json({ error: 'Connection not found' });
    }
  });

  router.delete('/connections/:id', (req, res) => {
    const { id } = req.params;
    const success = wsServer.closeConnection(id);
    if (success) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Connection not found' });
    }
  });

  // 推送管理API
  router.post('/push', (req, res) => {
    try {
      const { connectionId, message } = req.body;
      // 直接从connections Map中获取原始连接对象
      const connection = wsServer.connections.get(connectionId);
      if (connection) {
        wsServer.sendPushMessage(connection, message);
        res.json({ success: true });
      } else {
        res.status(404).json({ error: 'Connection not found' });
      }
    } catch (error) {
      logger.error('Push message error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  return router;
};
