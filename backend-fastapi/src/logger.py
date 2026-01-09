import logging
import os
from pathlib import Path
from logging.handlers import RotatingFileHandler

# 日志配置
LOG_LEVEL = os.getenv('LOG_LEVEL', 'INFO').upper()
LOG_DIR = Path(__file__).parent.parent / 'logs'

# 创建日志目录
LOG_DIR.mkdir(exist_ok=True)


def setup_logger():
    """设置日志系统"""
    # 创建logger
    logger = logging.getLogger()
    logger.setLevel(getattr(logging, LOG_LEVEL))

    # 清除已有的handlers
    logger.handlers.clear()

    # 格式化器
    formatter = logging.Formatter(
        '%(asctime)s - %(name)s - %(levelname)s - %(message)s',
        datefmt='%Y-%m-%d %H:%M:%S'
    )

    # 控制台处理器
    console_handler = logging.StreamHandler()
    console_handler.setLevel(logging.INFO)
    console_handler.setFormatter(formatter)
    logger.addHandler(console_handler)

    # 所有日志文件处理器
    combined_handler = RotatingFileHandler(
        LOG_DIR / 'combined.log',
        maxBytes=10 * 1024 * 1024,  # 10MB
        backupCount=5,
        encoding='utf-8'
    )
    combined_handler.setLevel(logging.DEBUG)
    combined_handler.setFormatter(formatter)
    logger.addHandler(combined_handler)

    # 错误日志文件处理器
    error_handler = RotatingFileHandler(
        LOG_DIR / 'error.log',
        maxBytes=10 * 1024 * 1024,  # 10MB
        backupCount=5,
        encoding='utf-8'
    )
    error_handler.setLevel(logging.ERROR)
    error_handler.setFormatter(formatter)
    logger.addHandler(error_handler)

    return logger


# 初始化日志系统
logger = setup_logger()
