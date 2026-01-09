const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const { v4: uuidv4 } = require('uuid');
const logger = require('../logger');

const CONFIG_DIR = process.env.CONFIG_DIR || path.join(__dirname, '../../configs');

class ConfigManager {
  constructor() {
    this.configs = new Map();
    this.loadConfigs();
  }

  loadConfigs() {
    try {
      if (!fs.existsSync(CONFIG_DIR)) {
        fs.mkdirSync(CONFIG_DIR, { recursive: true });
      }

      const files = fs.readdirSync(CONFIG_DIR);
      for (const file of files) {
        if (file.endsWith('.yaml') || file.endsWith('.yml')) {
          const filePath = path.join(CONFIG_DIR, file);
          const content = fs.readFileSync(filePath, 'utf8');
          const config = yaml.load(content);
          
          // 为缺少createdAt字段的配置添加默认值
          if (!config.createdAt) {
            // 使用updatedAt作为默认值，如果updatedAt也没有则使用当前时间
            config.createdAt = config.updatedAt || new Date().toISOString();
            // 保存更新后的配置
            const updatedContent = yaml.dump(config);
            fs.writeFileSync(filePath, updatedContent, 'utf8');
            logger.info(`Updated configuration with createdAt: ${config.id}`);
          }
          
          this.configs.set(config.id, config);
        }
      }
      logger.info(`Loaded ${this.configs.size} configurations`);
    } catch (error) {
      logger.error('Error loading configurations:', error);
    }
  }

  getAllConfigs() {
    return Array.from(this.configs.values());
  }

  getConfig(id) {
    return this.configs.get(id);
  }

  getConfigByPath(path) {
    return Array.from(this.configs.values()).find(config => {
      if (config.pathType === 'regex') {
        try {
          const regex = new RegExp(config.path);
          return regex.test(path);
        } catch (error) {
          logger.error(`Invalid regex pattern for config ${config.id}: ${error.message}`);
          return false;
        }
      } else {
        // Default to exact match
        return config.path === path;
      }
    });
  }

  saveConfig(config) {
    try {
      if (!config.id) {
        config.id = uuidv4();
        config.createdAt = new Date().toISOString();
      }
      config.updatedAt = new Date().toISOString();

      this.configs.set(config.id, config);
      
      const filePath = path.join(CONFIG_DIR, `${config.id}.yaml`);
      const content = yaml.dump(config);
      fs.writeFileSync(filePath, content, 'utf8');
      
      logger.info(`Saved configuration: ${config.id}`);
      return config;
    } catch (error) {
      logger.error('Error saving configuration:', error);
      throw error;
    }
  }

  deleteConfig(id) {
    try {
      this.configs.delete(id);
      
      const filePath = path.join(CONFIG_DIR, `${id}.yaml`);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      
      logger.info(`Deleted configuration: ${id}`);
      return true;
    } catch (error) {
      logger.error('Error deleting configuration:', error);
      throw error;
    }
  }

  validateConfig(config) {
    const errors = [];

    if (!config.path || typeof config.path !== 'string') {
      errors.push('Path is required and must be a string');
    }

    if (!config.handshake || typeof config.handshake !== 'object') {
      errors.push('Handshake configuration is required');
    } else {
      if (typeof config.handshake.status !== 'number') {
        errors.push('Handshake status must be a number');
      }
    }

    if (!Array.isArray(config.rules)) {
      errors.push('Rules must be an array');
    }

    if (!Array.isArray(config.push_messages)) {
      errors.push('Push messages must be an array');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}

module.exports = new ConfigManager();
