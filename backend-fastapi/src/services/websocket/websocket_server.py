import asyncio
import json
import uuid
from datetime import datetime
from typing import Dict, Any, Optional, List
from fastapi import WebSocket, WebSocketDisconnect
import logging

from src.config.config_manager import config_manager
from src.services.matcher.matcher import matcher

logger = logging.getLogger(__name__)


class Connection:
    """WebSocket连接对象"""

    def __init__(self, websocket: WebSocket, connection_id: str, client_id: str, path: str, config_id: str):
        self.id = connection_id
        self.client_id = client_id
        self.path = path
        self.config_id = config_id
        self.status = 'connected'
        self.connected_at = datetime.now().isoformat()
        self.disconnected_at: Optional[str] = None
        self.websocket = websocket
        self.messages: List[Dict[str, Any]] = []
        self.active_tasks: List[asyncio.Task] = []


class WebSocketMockServer:
    """WebSocket Mock 服务器"""

    def __init__(self):
        self.connections: Dict[str, Connection] = {}

    async def handle_websocket(self, websocket: WebSocket, path: str):
        """处理WebSocket连接"""
        # 查找配置
        config = config_manager.get_config_by_path(path)

        if not config:
            logger.warning(f"No config found for path: {path}")
            await websocket.close(code=1008, reason="No configuration found")
            return

        # 检查握手状态
        handshake = config.get('handshake', {})
        if handshake.get('status') != 101:
            logger.info(f"Handshake failed for path {path}, status: {handshake.get('status')}")
            await websocket.close(code=1008, reason="Handshake failed")
            return

        # 接受连接
        await websocket.accept()

        # 创建连接对象
        connection_id = str(uuid.uuid4())
        client_id = websocket.headers.get('sec-websocket-key', str(uuid.uuid4()))

        connection = Connection(
            websocket=websocket,
            connection_id=connection_id,
            client_id=client_id,
            path=path,
            config_id=config['id']
        )

        self.connections[connection_id] = connection
        logger.info(f"New connection: {connection_id}, client: {client_id}, path: {path}")

        # 安排推送消息
        asyncio.create_task(self.schedule_push_messages(connection, config))

        try:
            # 处理消息
            while True:
                # 接收消息
                data = await websocket.receive()

                if 'text' in data:
                    await self.handle_text_message(connection, data['text'], config)
                elif 'bytes' in data:
                    await self.handle_binary_message(connection, data['bytes'], config)

        except WebSocketDisconnect:
            await self.handle_close(connection)
        except Exception as e:
            logger.error(f"WebSocket error: {e}")
            await self.handle_close(connection)

    async def handle_text_message(self, connection: Connection, text: str, config: dict):
        """处理文本消息"""
        try:
            message_type = 'text'
            message_content = text

            # 检查是否为流式数据
            if text.startswith('data:'):
                message_type = 'stream'
            else:
                # 尝试解析为JSON
                try:
                    parsed = json.loads(text)
                    if isinstance(parsed, (dict, list)):
                        message_type = 'json'
                        message_content = parsed
                except json.JSONDecodeError:
                    pass

            # 创建消息记录
            incoming_message = {
                'id': str(uuid.uuid4()),
                'connectionId': connection.id,
                'clientId': connection.client_id,
                'direction': 'incoming',
                'type': message_type,
                'content': message_content,
                'timestamp': datetime.now().isoformat()
            }

            connection.messages.append(incoming_message)
            logger.info(f"Incoming message: {connection.id}, type: {message_type}")

            # 处理消息
            await self.process_message(connection, incoming_message, config)

        except Exception as e:
            logger.error(f"Error handling text message: {e}")

    async def handle_binary_message(self, connection: Connection, data: bytes, config: dict):
        """处理二进制消息"""
        try:
            # 尝试转换为UTF-8文本
            try:
                text = data.decode('utf-8')
                await self.handle_text_message(connection, text, config)
                return
            except UnicodeDecodeError:
                pass

            # 处理为二进制消息
            message_content = data.hex()

            incoming_message = {
                'id': str(uuid.uuid4()),
                'connectionId': connection.id,
                'clientId': connection.client_id,
                'direction': 'incoming',
                'type': 'binary',
                'content': message_content,
                'timestamp': datetime.now().isoformat()
            }

            connection.messages.append(incoming_message)
            logger.info(f"Incoming binary message: {connection.id}")

            await self.process_message(connection, incoming_message, config)

        except Exception as e:
            logger.error(f"Error handling binary message: {e}")

    async def process_message(self, connection: Connection, message: dict, config: dict):
        """处理消息并匹配规则"""
        matched_rule = matcher.match(message, config.get('rules', []))

        if matched_rule:
            response = matched_rule.get('response', {})
            delay = response.get('delay', 0) / 1000.0  # 转换为秒
            mutually_exclusive = matched_rule.get('mutuallyExclusive', False)

            # 如果是互斥规则，清除之前所有活跃的任务
            if mutually_exclusive:
                self.clear_active_tasks(connection)

            # 创建响应任务
            task = asyncio.create_task(
                self.send_response_delayed(connection, response, matched_rule.get('id'), delay)
            )
            connection.active_tasks.append(task)

    def clear_active_tasks(self, connection: Connection):
        """清除连接上所有活跃的任务"""
        for task in connection.active_tasks:
            if not task.done():
                task.cancel()
        connection.active_tasks.clear()

    async def send_response_delayed(self, connection: Connection, response: dict, matched_rule_id: Optional[str], delay: float):
        """延迟发送响应"""
        if delay > 0:
            await asyncio.sleep(delay)

        await self.send_response(connection, response, matched_rule_id)

    async def send_response(self, connection: Connection, response: dict, matched_rule_id: Optional[str] = None):
        """发送响应消息"""
        try:
            msg_type = response.get('type', 'text')
            data = response.get('data', '')

            if msg_type == 'json':
                # JSON类型
                response_data = json.dumps(data) if not isinstance(data, str) else data

                await connection.websocket.send_text(response_data)

                # 记录消息
                outgoing_message = {
                    'id': str(uuid.uuid4()),
                    'connectionId': connection.id,
                    'clientId': connection.client_id,
                    'direction': 'outgoing',
                    'type': msg_type,
                    'content': data,
                    'timestamp': datetime.now().isoformat(),
                    'matchedRuleId': matched_rule_id
                }
                connection.messages.append(outgoing_message)
                logger.info(f"Outgoing message: {connection.id}, type: {msg_type}")

            elif msg_type == 'stream':
                # 流式类型
                stream_messages = []

                if isinstance(data, str):
                    if data.startswith('['):
                        try:
                            messages = json.loads(data)
                            stream_messages = [
                                msg if msg.startswith('data:') else f'data:{msg}'
                                for msg in messages
                            ]
                        except json.JSONDecodeError:
                            stream_messages = [data if data.startswith('data:') else f'data:{data}']
                    elif 'data:' in data:
                        parts = data.split()
                        merged_parts = []
                        current_part = ''

                        for part in parts:
                            if part.startswith('data:'):
                                if current_part:
                                    merged_parts.append(current_part.strip())
                                current_part = part
                            elif current_part:
                                current_part += ' ' + part

                        if current_part:
                            merged_parts.append(current_part.strip())

                        stream_messages = [p for p in merged_parts if p.strip()]
                    else:
                        stream_messages = [f'data:{data}']
                elif isinstance(data, list):
                    stream_messages = [
                        msg if (isinstance(msg, str) and msg.startswith('data:')) else f'data:{json.dumps(msg) if not isinstance(msg, str) else msg}'
                        for msg in data
                    ]
                else:
                    stream_messages = [f'data:{json.dumps(data)}']

                # 发送流式消息
                interval = response.get('interval', 100) / 1000.0  # 转换为秒

                for idx, msg in enumerate(stream_messages):
                    if idx > 0:
                        await asyncio.sleep(interval)

                    await connection.websocket.send_text(msg)

                    # 记录每条流式消息
                    stream_message_log = {
                        'id': str(uuid.uuid4()),
                        'connectionId': connection.id,
                        'clientId': connection.client_id,
                        'direction': 'outgoing',
                        'type': 'stream',
                        'content': msg,
                        'timestamp': datetime.now().isoformat(),
                        'matchedRuleId': matched_rule_id
                    }
                    connection.messages.append(stream_message_log)

                logger.info(f"Outgoing stream messages: {connection.id}, count: {len(stream_messages)}")

            elif msg_type == 'file':
                # 文件/二进制类型
                if isinstance(data, str) and all(c in '0123456789abcdefABCDEF' for c in data):
                    binary_data = bytes.fromhex(data)
                else:
                    binary_data = data.encode() if isinstance(data, str) else data

                # 添加特殊标记
                await connection.websocket.send_text(f'__BINARY__:{binary_data.hex()}')

                # 记录消息
                outgoing_message = {
                    'id': str(uuid.uuid4()),
                    'connectionId': connection.id,
                    'clientId': connection.client_id,
                    'direction': 'outgoing',
                    'type': msg_type,
                    'content': data,
                    'timestamp': datetime.now().isoformat(),
                    'matchedRuleId': matched_rule_id
                }
                connection.messages.append(outgoing_message)
                logger.info(f"Outgoing file message: {connection.id}")

            else:
                # 文本类型
                await connection.websocket.send_text(str(data))

                # 记录消息
                outgoing_message = {
                    'id': str(uuid.uuid4()),
                    'connectionId': connection.id,
                    'clientId': connection.client_id,
                    'direction': 'outgoing',
                    'type': msg_type,
                    'content': data,
                    'timestamp': datetime.now().isoformat(),
                    'matchedRuleId': matched_rule_id
                }
                connection.messages.append(outgoing_message)
                logger.info(f"Outgoing message: {connection.id}, type: {msg_type}")

        except Exception as e:
            logger.error(f"Failed to send response: {e}")

    async def schedule_push_messages(self, connection: Connection, config: dict):
        """安排推送消息"""
        push_messages = config.get('push_messages', [])

        for push_msg in push_messages:
            delay = push_msg.get('delay', 0) / 1000.0  # 转换为秒

            # 延迟后发送第一次推送
            await asyncio.sleep(delay)
            await self.send_push_message(connection, push_msg)

            # 如果有interval，设置定时推送
            if push_msg.get('interval'):
                asyncio.create_task(self.setup_interval_push(connection, push_msg))

    async def setup_interval_push(self, connection: Connection, push_msg: dict):
        """设置定时推送"""
        interval = push_msg.get('interval', 5000) / 1000.0  # 转换为秒

        while connection.status == 'connected':
            await asyncio.sleep(interval)
            if connection.status == 'connected':
                await self.send_push_message(connection, push_msg)

    async def send_push_message(self, connection: Connection, push_msg: dict):
        """发送推送消息"""
        try:
            msg_type = push_msg.get('type', 'text')
            data = push_msg.get('data', '')

            if msg_type == 'json':
                push_data = json.dumps(data) if not isinstance(data, str) else data
                await connection.websocket.send_text(push_data)

                push_message = {
                    'id': str(uuid.uuid4()),
                    'connectionId': connection.id,
                    'clientId': connection.client_id,
                    'direction': 'push',
                    'type': msg_type,
                    'content': data,
                    'timestamp': datetime.now().isoformat()
                }
                connection.messages.append(push_message)
                logger.info(f"Push message: {connection.id}, type: {msg_type}")

            elif msg_type == 'stream':
                # 流式推送处理（类似send_response）
                stream_messages = []

                if isinstance(data, str):
                    if data.startswith('['):
                        try:
                            messages = json.loads(data)
                            stream_messages = [
                                msg if msg.startswith('data:') else f'data:{msg}'
                                for msg in messages
                            ]
                        except json.JSONDecodeError:
                            stream_messages = [data if data.startswith('data:') else f'data:{data}']
                    else:
                        stream_messages = [f'data:{data}']
                elif isinstance(data, list):
                    stream_messages = [
                        msg if (isinstance(msg, str) and msg.startswith('data:')) else f'data:{json.dumps(msg) if not isinstance(msg, str) else msg}'
                        for msg in data
                    ]
                else:
                    stream_messages = [f'data:{json.dumps(data)}']

                interval = push_msg.get('streamInterval', 100) / 1000.0

                for idx, msg in enumerate(stream_messages):
                    if idx > 0:
                        await asyncio.sleep(interval)

                    await connection.websocket.send_text(msg)

                    stream_message_log = {
                        'id': str(uuid.uuid4()),
                        'connectionId': connection.id,
                        'clientId': connection.client_id,
                        'direction': 'push',
                        'type': 'stream',
                        'content': msg,
                        'timestamp': datetime.now().isoformat()
                    }
                    connection.messages.append(stream_message_log)

                logger.info(f"Push stream messages: {connection.id}, count: {len(stream_messages)}")

            elif msg_type == 'file':
                if isinstance(data, str) and all(c in '0123456789abcdefABCDEF' for c in data):
                    binary_data = bytes.fromhex(data)
                else:
                    binary_data = data.encode() if isinstance(data, str) else data

                await connection.websocket.send_text(f'__BINARY__:{binary_data.hex()}')

                push_message = {
                    'id': str(uuid.uuid4()),
                    'connectionId': connection.id,
                    'clientId': connection.client_id,
                    'direction': 'push',
                    'type': msg_type,
                    'content': data,
                    'timestamp': datetime.now().isoformat()
                }
                connection.messages.append(push_message)
                logger.info(f"Push file message: {connection.id}")

            else:
                await connection.websocket.send_text(str(data))

                push_message = {
                    'id': str(uuid.uuid4()),
                    'connectionId': connection.id,
                    'clientId': connection.client_id,
                    'direction': 'push',
                    'type': msg_type,
                    'content': data,
                    'timestamp': datetime.now().isoformat()
                }
                connection.messages.append(push_message)
                logger.info(f"Push message: {connection.id}, type: {msg_type}")

        except Exception as e:
            logger.error(f"Failed to send push message: {e}")

    async def handle_close(self, connection: Connection):
        """处理连接关闭"""
        connection.status = 'disconnected'
        connection.disconnected_at = datetime.now().isoformat()
        logger.info(f"Connection closed: {connection.id}, client: {connection.client_id}")

        # 清除活跃任务
        self.clear_active_tasks(connection)

        # 从连接字典中删除
        if connection.id in self.connections:
            del self.connections[connection.id]

    def get_connections(self) -> List[dict]:
        """获取所有连接"""
        return [
            {
                'id': conn.id,
                'clientId': conn.client_id,
                'path': conn.path,
                'configId': conn.config_id,
                'status': conn.status,
                'connectedAt': conn.connected_at,
                'disconnectedAt': conn.disconnected_at
            }
            for conn in self.connections.values()
        ]

    def get_connection(self, connection_id: str) -> Optional[dict]:
        """获取单个连接"""
        conn = self.connections.get(connection_id)
        if not conn:
            return None

        return {
            'id': conn.id,
            'clientId': conn.client_id,
            'path': conn.path,
            'configId': conn.config_id,
            'status': conn.status,
            'connectedAt': conn.connected_at,
            'disconnectedAt': conn.disconnected_at,
            'messages': conn.messages
        }

    async def close_connection(self, connection_id: str) -> bool:
        """关闭连接"""
        conn = self.connections.get(connection_id)
        if conn:
            await conn.websocket.close()
            return True
        return False


# 创建单例
ws_server = WebSocketMockServer()
