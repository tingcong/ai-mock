const logger = require('../../logger');

class MessageMatcher {
  constructor() {}

  match(message, rules) {
    for (const rule of rules) {
      if (this.matchRule(message, rule)) {
        return rule;
      }
    }
    return null;
  }

  matchRule(message, rule) {
    try {
      const { match } = rule;
      const { type, content } = message;

      if (match.type && match.type !== type) {
        return false;
      }

      if (type === 'text' || type === 'stream') {
        return this.matchTextMessage(content, match);
      } else if (type === 'json') {
        return this.matchJsonMessage(content, match);
      } else if (type === 'file') {
        return this.matchBinaryMessage(content, match);
      }

      return false;
    } catch (error) {
      logger.error('Error matching rule:', error);
      return false;
    }
  }

  matchTextMessage(content, match) {
    if (match.contains && !content.includes(match.contains)) {
      return false;
    }
    return true;
  }

  matchJsonMessage(content, match) {
    try {
      const jsonContent = typeof content === 'string' ? JSON.parse(content) : content;
      
      if (match.field) {
        const fieldValue = this.getNestedValue(jsonContent, match.field);
        if (match.equals !== undefined && fieldValue !== match.equals) {
          return false;
        }
      }
      return true;
    } catch (error) {
      logger.error('Error matching JSON message:', error);
      return false;
    }
  }

  matchBinaryMessage(content, match) {
    return false;
  }

  getNestedValue(obj, path) {
    const keys = path.split('.');
    let value = obj;
    
    for (const key of keys) {
      if (value === null || value === undefined) {
        return undefined;
      }
      value = value[key];
    }
    
    return value;
  }
}

module.exports = new MessageMatcher();
