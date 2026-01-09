import os
import re
from pathlib import Path
from typing import Dict, List, Optional
from datetime import datetime
import yaml
import uuid
import logging

logger = logging.getLogger(__name__)

CONFIG_DIR = os.getenv('CONFIG_DIR', str(Path(__file__).parent.parent.parent / 'configs'))


class ConfigManager:
    """配置管理器，负责加载、保存和验证配置"""

    def __init__(self):
        self.configs: Dict[str, dict] = {}
        self.load_configs()

    def load_configs(self):
        """从配置目录加载所有YAML配置文件"""
        try:
            config_path = Path(CONFIG_DIR)
            if not config_path.exists():
                config_path.mkdir(parents=True, exist_ok=True)

            for file in config_path.glob('*.yaml'):
                try:
                    with open(file, 'r', encoding='utf-8') as f:
                        config = yaml.safe_load(f)

                        # 为缺少createdAt字段的配置添加默认值
                        if 'createdAt' not in config:
                            config['createdAt'] = config.get('updatedAt', datetime.now().isoformat())
                            # 保存更新后的配置
                            with open(file, 'w', encoding='utf-8') as fw:
                                yaml.dump(config, fw, allow_unicode=True)
                            logger.info(f"Updated configuration with createdAt: {config['id']}")

                        self.configs[config['id']] = config
                except Exception as e:
                    logger.error(f"Error loading config file {file}: {e}")

            for file in config_path.glob('*.yml'):
                try:
                    with open(file, 'r', encoding='utf-8') as f:
                        config = yaml.safe_load(f)

                        if 'createdAt' not in config:
                            config['createdAt'] = config.get('updatedAt', datetime.now().isoformat())
                            with open(file, 'w', encoding='utf-8') as fw:
                                yaml.dump(config, fw, allow_unicode=True)
                            logger.info(f"Updated configuration with createdAt: {config['id']}")

                        self.configs[config['id']] = config
                except Exception as e:
                    logger.error(f"Error loading config file {file}: {e}")

            logger.info(f"Loaded {len(self.configs)} configurations")
        except Exception as e:
            logger.error(f"Error loading configurations: {e}")

    def get_all_configs(self) -> List[dict]:
        """获取所有配置"""
        return list(self.configs.values())

    def get_config(self, config_id: str) -> Optional[dict]:
        """根据ID获取配置"""
        return self.configs.get(config_id)

    def get_config_by_path(self, path: str) -> Optional[dict]:
        """根据路径获取配置，支持精确匹配和正则匹配"""
        for config in self.configs.values():
            if config.get('pathType') == 'regex':
                try:
                    pattern = re.compile(config['path'])
                    if pattern.match(path):
                        return config
                except re.error as e:
                    logger.error(f"Invalid regex pattern for config {config['id']}: {e}")
            else:
                # 默认精确匹配
                if config.get('path') == path:
                    return config
        return None

    def save_config(self, config: dict) -> dict:
        """保存配置到文件和内存"""
        try:
            if 'id' not in config:
                config['id'] = str(uuid.uuid4())
                config['createdAt'] = datetime.now().isoformat()

            config['updatedAt'] = datetime.now().isoformat()

            self.configs[config['id']] = config

            file_path = Path(CONFIG_DIR) / f"{config['id']}.yaml"
            with open(file_path, 'w', encoding='utf-8') as f:
                yaml.dump(config, f, allow_unicode=True)

            logger.info(f"Saved configuration: {config['id']}")
            return config
        except Exception as e:
            logger.error(f"Error saving configuration: {e}")
            raise

    def delete_config(self, config_id: str):
        """删除配置"""
        try:
            if config_id in self.configs:
                del self.configs[config_id]

            file_path = Path(CONFIG_DIR) / f"{config_id}.yaml"
            if file_path.exists():
                file_path.unlink()

            logger.info(f"Deleted configuration: {config_id}")
            return True
        except Exception as e:
            logger.error(f"Error deleting configuration: {e}")
            raise

    def validate_config(self, config: dict) -> dict:
        """验证配置"""
        errors = []

        if not config.get('path') or not isinstance(config['path'], str):
            errors.append('Path is required and must be a string')

        if not config.get('handshake') or not isinstance(config['handshake'], dict):
            errors.append('Handshake configuration is required')
        else:
            if not isinstance(config['handshake'].get('status'), int):
                errors.append('Handshake status must be a number')

        if not isinstance(config.get('rules'), list):
            errors.append('Rules must be an array')

        if not isinstance(config.get('push_messages'), list):
            errors.append('Push messages must be an array')

        return {
            'valid': len(errors) == 0,
            'errors': errors
        }


# 创建单例
config_manager = ConfigManager()
