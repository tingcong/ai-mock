from fastapi import APIRouter, HTTPException
from typing import Dict, Any
import logging

from src.config.config_manager import config_manager
from src.services.websocket.websocket_server import ws_server

logger = logging.getLogger(__name__)

router = APIRouter()


# 配置管理API
@router.get('/configs')
async def get_configs():
    """获取所有配置"""
    configs = config_manager.get_all_configs()
    return configs


@router.get('/configs/{config_id}')
async def get_config(config_id: str):
    """获取单个配置"""
    config = config_manager.get_config(config_id)
    if config:
        return config
    raise HTTPException(status_code=404, detail='Config not found')


@router.post('/configs', status_code=201)
async def create_config(config: Dict[str, Any]):
    """创建配置"""
    try:
        saved_config = config_manager.save_config(config)
        return saved_config
    except Exception as e:
        logger.error(f"Error creating config: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.put('/configs/{config_id}')
async def update_config(config_id: str, config: Dict[str, Any]):
    """更新配置"""
    try:
        config['id'] = config_id
        updated_config = config_manager.save_config(config)
        return updated_config
    except Exception as e:
        logger.error(f"Error updating config: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete('/configs/{config_id}')
async def delete_config(config_id: str):
    """删除配置"""
    try:
        config_manager.delete_config(config_id)
        return {'success': True}
    except Exception as e:
        logger.error(f"Error deleting config: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post('/configs/validate')
async def validate_config(config: Dict[str, Any]):
    """验证配置"""
    try:
        validation = config_manager.validate_config(config)
        return validation
    except Exception as e:
        logger.error(f"Error validating config: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# 连接监控API
@router.get('/connections')
async def get_connections():
    """获取所有连接"""
    connections = ws_server.get_connections()
    return connections


@router.get('/connections/{connection_id}')
async def get_connection(connection_id: str):
    """获取单个连接"""
    connection = ws_server.get_connection(connection_id)
    if connection:
        return connection
    raise HTTPException(status_code=404, detail='Connection not found')


@router.delete('/connections/{connection_id}')
async def close_connection(connection_id: str):
    """关闭连接"""
    success = await ws_server.close_connection(connection_id)
    if success:
        return {'success': True}
    raise HTTPException(status_code=404, detail='Connection not found')


# 推送管理API
@router.post('/push')
async def push_message(data: Dict[str, Any]):
    """推送消息"""
    try:
        connection_id = data.get('connectionId')
        message = data.get('message')

        if not connection_id or not message:
            raise HTTPException(status_code=400, detail='connectionId and message are required')

        # 获取连接对象
        if connection_id not in ws_server.connections:
            raise HTTPException(status_code=404, detail='Connection not found')

        connection = ws_server.connections[connection_id]
        await ws_server.send_push_message(connection, message)

        return {'success': True}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Push message error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
