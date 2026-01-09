import json
import logging
from typing import Optional, Dict, Any, List

logger = logging.getLogger(__name__)


class MessageMatcher:
    """消息匹配器，用于匹配消息和规则"""

    def match(self, message: Dict[str, Any], rules: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
        """匹配消息到规则"""
        for rule in rules:
            if self.match_rule(message, rule):
                return rule
        return None

    def match_rule(self, message: Dict[str, Any], rule: Dict[str, Any]) -> bool:
        """检查消息是否匹配规则"""
        try:
            match = rule.get('match', {})
            msg_type = message.get('type')
            content = message.get('content')

            # 检查消息类型
            if match.get('type') and match['type'] != msg_type:
                return False

            # 根据消息类型匹配
            if msg_type in ['text', 'stream']:
                return self.match_text_message(content, match)
            elif msg_type == 'json':
                return self.match_json_message(content, match)
            elif msg_type == 'file':
                return self.match_binary_message(content, match)

            return False
        except Exception as e:
            logger.error(f"Error matching rule: {e}")
            return False

    def match_text_message(self, content: str, match: Dict[str, Any]) -> bool:
        """匹配文本消息"""
        if 'contains' in match:
            if match['contains'] not in content:
                return False
        return True

    def match_json_message(self, content: Any, match: Dict[str, Any]) -> bool:
        """匹配JSON消息"""
        try:
            # 如果content是字符串，尝试解析为JSON
            json_content = json.loads(content) if isinstance(content, str) else content

            # 检查字段匹配
            if 'field' in match:
                field_value = self.get_nested_value(json_content, match['field'])
                if 'equals' in match and field_value != match['equals']:
                    return False

            return True
        except Exception as e:
            logger.error(f"Error matching JSON message: {e}")
            return False

    def match_binary_message(self, content: Any, match: Dict[str, Any]) -> bool:
        """匹配二进制消息"""
        # 暂不支持二进制消息匹配
        return False

    def get_nested_value(self, obj: Any, path: str) -> Any:
        """获取嵌套对象的值"""
        keys = path.split('.')
        value = obj

        for key in keys:
            if value is None:
                return None
            if isinstance(value, dict):
                value = value.get(key)
            else:
                return None

        return value


# 创建单例
matcher = MessageMatcher()
