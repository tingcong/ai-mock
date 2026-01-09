import React, { useState, useRef, useEffect } from 'react';
import { Card, Input, Button, Space, Form, List, message, Divider, Select, Tag, Checkbox } from 'antd';
import { SendOutlined, ReloadOutlined, CloseOutlined, PaperClipOutlined } from '@ant-design/icons';

const { Option } = Select;

const TestTool = () => {
  const [form] = Form.useForm();
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [messageType, setMessageType] = useState('text');
  const [selectedFile, setSelectedFile] = useState(null);
  const [abortPrevious, setAbortPrevious] = useState(true); // 控制是否发送新消息后中止之前的响应
  const wsRef = useRef(null);
  const [wsUrl, setWsUrl] = useState('ws://localhost:3001');

  const handleConnect = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      message.error('已连接，请先断开');
      return;
    }

    try {
      const ws = new WebSocket(wsUrl);
      
      ws.onopen = () => {
        setConnected(true);
        message.success('连接成功');
        setMessages([
          ...messages,
          {
            id: Date.now(),
            direction: 'system',
            content: '连接已建立',
            timestamp: new Date().toLocaleString(),
          },
        ]);
      };

      ws.onmessage = (event) => {
      let messageContent = event.data;
      let messageContentType = 'text';
      
      // 检查是否为文件或二进制消息
      if (event.data instanceof Blob || event.data instanceof ArrayBuffer) {
        messageContentType = 'file';
        // 将二进制数据转换为可读格式
        if (event.data instanceof ArrayBuffer) {
          const buffer = Buffer.from(event.data);
          messageContent = `文件数据 (${buffer.length} 字节)`;
        } else if (event.data instanceof Blob) {
          // 对于Blob类型，需要转换为ArrayBuffer再处理
          const reader = new FileReader();
          reader.onload = (e) => {
            const buffer = Buffer.from(e.target.result);
            messageContent = `文件数据 (${buffer.length} 字节)`;
            setMessages([
              ...messages,
              {
                id: Date.now(),
                direction: 'incoming',
                content: messageContent,
                type: 'file',
                timestamp: new Date().toLocaleString(),
              },
            ]);
          };
          reader.readAsArrayBuffer(event.data);
          return; // 等待异步读取完成
        }
      } else if (typeof event.data === 'string') {
        // 检查是否是从后端推送的二进制消息
        // 后端会在消息类型为binary时，在消息内容前添加特殊标记
        if (event.data.startsWith('__BINARY__:')) {
          messageContentType = 'binary';
          messageContent = event.data.substring(11); // 移除标记
        } else if (event.data.startsWith('data:')) {
          // 流式消息
          messageContentType = 'stream';
        } else {
          // 文本类型消息处理
          try {
            const parsed = JSON.parse(event.data);
            // 只有当JSON解析后是对象或数组时，才识别为JSON类型
            if (typeof parsed === 'object' && parsed !== null) {
              messageContent = parsed;
              messageContentType = 'json';
            } else {
              // 解析成功但不是对象或数组，仍保持文本类型
              messageContentType = 'text';
            }
          } catch {
            // 解析失败，保持文本类型
            messageContentType = 'text';
          }
        }
      }

      setMessages([
        ...messages,
        {
          id: Date.now(),
          direction: 'incoming',
          content: messageContent,
          type: messageContentType,
          timestamp: new Date().toLocaleString(),
        },
      ]);
    };

      ws.onerror = (error) => {
        message.error(`连接错误: ${error.message}`);
        setMessages([
          ...messages,
          {
            id: Date.now(),
            direction: 'system',
            content: `连接错误: ${error.message}`,
            timestamp: new Date().toLocaleString(),
          },
        ]);
      };

      ws.onclose = () => {
        setConnected(false);
        message.info('连接已断开');
        setMessages([
          ...messages,
          {
            id: Date.now(),
            direction: 'system',
            content: '连接已断开',
            timestamp: new Date().toLocaleString(),
          },
        ]);
      };

      wsRef.current = ws;
    } catch (error) {
      message.error(`连接失败: ${error.message}`);
    }
  };

  const handleDisconnect = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
      setConnected(false);
    }
  };

  const handleSendMessage = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      message.error('请先建立连接');
      return;
    }

    if (!inputMessage.trim()) {
      message.error('请输入消息内容');
      return;
    }

    let messageContent = inputMessage;
    
    if (messageType === 'json') {
      try {
        messageContent = JSON.parse(inputMessage);
        messageContent = JSON.stringify(messageContent);
      } catch (error) {
        message.error('JSON格式错误');
        return;
      }
    } else if (messageType === 'stream') {
      // 确保流式消息以data:开头
      if (!inputMessage.startsWith('data:')) {
        messageContent = `data:${inputMessage}`;
      }
    }

    try {
      wsRef.current.send(messageContent);
      setMessages([
        ...messages,
        {
          id: Date.now(),
          direction: 'outgoing',
          content: messageType === 'json' ? JSON.parse(inputMessage) : inputMessage,
          type: messageType,
          timestamp: new Date().toLocaleString(),
        },
      ]);
      setInputMessage('');
    } catch (error) {
      message.error(`发送失败: ${error.message}`);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleSendFile = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      message.error('请先建立连接');
      return;
    }

    if (!selectedFile) {
      message.error('请选择要发送的文件');
      return;
    }

    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        // 发送文件数据
        wsRef.current.send(e.target.result);
        
        // 记录发送的文件消息
        setMessages([
          ...messages,
          {
            id: Date.now(),
            direction: 'outgoing',
            content: `文件: ${selectedFile.name} (${(selectedFile.size / 1024).toFixed(2)}KB)`,
            type: 'file',
            timestamp: new Date().toLocaleString(),
          },
        ]);
        
        // 清空选择的文件
        setSelectedFile(null);
        // 清空文件输入
        const fileInput = document.querySelector('input[type="file"]');
        if (fileInput) {
          fileInput.value = '';
        }
        
        message.success('文件发送成功');
      } catch (error) {
        message.error(`文件发送失败: ${error.message}`);
      }
    };
    
    reader.onerror = (error) => {
      message.error(`文件读取失败: ${error.message}`);
    };
    
    // 读取文件为ArrayBuffer发送
    reader.readAsArrayBuffer(selectedFile);
  };

  const handleClearMessages = () => {
    setMessages([]);
  };

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return (
    <Card style={{ width: '100%' }}>
      <h2>WebSocket测试工具</h2>
      
      <Divider>连接设置</Divider>
      <Space wrap style={{ marginBottom: 16 }}>
        <Input
          placeholder="WebSocket URL"
          value={wsUrl}
          onChange={(e) => setWsUrl(e.target.value)}
          style={{ width: 300 }}
        />
        {!connected ? (
          <Button type="primary" onClick={handleConnect} icon={<ReloadOutlined />}>
            连接
          </Button>
        ) : (
          <Button danger onClick={handleDisconnect} icon={<CloseOutlined />}>
            断开
          </Button>
        )}
      </Space>
      
      <Divider>消息收发</Divider>
      
      <div style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            value={messageType}
            onChange={setMessageType}
            style={{ width: 120 }}
          >
            <Option value="text">文本</Option>
            <Option value="json">JSON</Option>
            <Option value="stream">流式</Option>
            <Option value="file">文件</Option>
          </Select>
          
          <Checkbox
            checked={abortPrevious}
            onChange={(e) => setAbortPrevious(e.target.checked)}
          >
            发送新消息时中止之前的响应
          </Checkbox>
          
          {messageType === 'file' ? (
            <Space>
              <input
                type="file"
                onChange={(e) => handleFileChange(e)}
                style={{ margin: '0 8px' }}
              />
              {selectedFile && (
                <span style={{ margin: '0 8px' }}>{selectedFile.name}</span>
              )}
              <Button type="primary" onClick={handleSendFile} icon={<SendOutlined />} disabled={!selectedFile}>
                发送文件
              </Button>
            </Space>
          ) : (
            <>
              <Input
                placeholder="输入消息"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onPressEnter={handleSendMessage}
                style={{ flex: 1, margin: '0 8px' }}
              />
              <Button type="primary" onClick={handleSendMessage} icon={<SendOutlined />}>
                发送
              </Button>
            </>
          )}
          
          <Button onClick={handleClearMessages} icon={<CloseOutlined />}>
            清空
          </Button>
        </Space>
      </div>
      
      <div style={{ height: 400, overflow: 'auto', border: '1px solid #f0f0f0', borderRadius: 4, padding: 8 }}>
        {messages.length > 0 ? (
          <List
            dataSource={messages}
            renderItem={(item) => (
              <List.Item key={item.id}>
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  marginBottom: 8,
                  padding: 8,
                  backgroundColor: item.direction === 'incoming' ? '#f6ffed' : item.direction === 'outgoing' ? '#e6f7ff' : '#fffbe6',
                  borderRadius: 4,
                  borderLeft: `3px solid ${item.direction === 'incoming' ? '#52c41a' : item.direction === 'outgoing' ? '#1890ff' : '#faad14'}`,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#999' }}>
                    <span>
                      {item.direction === 'incoming' ? '接收' : item.direction === 'outgoing' ? '发送' : '系统'}
                      {item.type && <Tag style={{ marginLeft: 8 }}>{item.type}</Tag>}
                    </span>
                    <span>{item.timestamp}</span>
                  </div>
                  <div style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>
                    {typeof item.content === 'object' ? JSON.stringify(item.content, null, 2) : item.content}
                  </div>
                </div>
              </List.Item>
            )}
          />
        ) : (
          <div style={{ textAlign: 'center', padding: '80px 0', color: '#999' }}>
            <p>暂无消息记录</p>
            <p style={{ fontSize: 12, marginTop: 8 }}>连接到WebSocket服务并发送消息后，消息将显示在这里</p>
          </div>
        )}
      </div>
    </Card>
  );
};

export default TestTool;
