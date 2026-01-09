import React, { useState, useEffect } from 'react';
import { Card, Table, Select, Tag, Button, Space, DatePicker, Input, Divider } from 'antd';
import { SyncOutlined, ClearOutlined } from '@ant-design/icons';
import useConnectionStore from '../../stores/connectionStore';

const { Option } = Select;
const { RangePicker } = DatePicker;
const { Search } = Input;

const MessageLog = () => {
  const [filteredMessages, setFilteredMessages] = useState([]);
  const [selectedConnectionId, setSelectedConnectionId] = useState(null);
  const [messageType, setMessageType] = useState(null);
  const [messageDirection, setMessageDirection] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [dateRange, setDateRange] = useState(null);
  // 分页状态管理
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
  });

  const { connections, fetchConnections, fetchConnection, selectedConnection } = useConnectionStore();

  useEffect(() => {
    fetchConnections();
  }, [fetchConnections]);

  useEffect(() => {
    if (selectedConnectionId) {
      fetchConnection(selectedConnectionId);
    }
  }, [selectedConnectionId, fetchConnection]);

  // 当selectedConnection变化时，更新过滤后的消息
  useEffect(() => {
    if (selectedConnection) {
      setFilteredMessages(selectedConnection.messages || []);
    } else {
      setFilteredMessages([]);
    }
  }, [selectedConnection]);

  const handleFilter = () => {
    let result = selectedConnection ? [...(selectedConnection.messages || [])] : [];
    
    if (messageType) {
      result = result.filter(msg => msg.type === messageType);
    }
    
    if (messageDirection) {
      result = result.filter(msg => msg.direction === messageDirection);
    }
    
    if (searchText) {
      result = result.filter(msg => {
        const content = typeof msg.content === 'object' ? JSON.stringify(msg.content) : msg.content;
        return content.includes(searchText);
      });
    }
    
    if (dateRange && dateRange.length === 2) {
      const [start, end] = dateRange;
      result = result.filter(msg => {
        const msgDate = new Date(msg.timestamp);
        return msgDate >= start && msgDate <= end;
      });
    }
    
    setFilteredMessages(result);
  };

  const handleClearFilter = () => {
    setMessageType(null);
    setMessageDirection(null);
    setSearchText('');
    setDateRange(null);
    setFilteredMessages(selectedConnection ? [...(selectedConnection.messages || [])] : []);
  };

  const columns = [
    {
      title: '时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      render: (time) => new Date(time).toLocaleString(),
    },
    {
      title: '方向',
      dataIndex: 'direction',
      key: 'direction',
      render: (direction) => {
        let color = 'blue';
        let text = '未知';
        if (direction === 'incoming') {
          color = 'green';
          text = '客户端→服务器';
        } else if (direction === 'outgoing') {
          color = 'blue';
          text = '服务器→客户端';
        } else if (direction === 'push') {
          color = 'purple';
          text = '服务器推送';
        }
        return <Tag color={color}>{text}</Tag>;
      },
    },
    {title: '类型',
        dataIndex: 'type',
        key: 'type',
        render: (type) => {
          let color, text;
          switch (type) {
            case 'text':
              color = 'green';
              text = '文本';
              break;
            case 'json':
              color = 'orange';
              text = 'JSON';
              break;
            case 'stream':
              color = 'blue';
              text = '流式';
              break;
            case 'file':
              color = 'purple';
              text = '文件';
              break;
            case 'binary':
            default:
              color = 'red';
              text = '二进制';
              break;
          }
          return <Tag color={color}>{text}</Tag>;
        },
      },
    {
      title: '内容',
      dataIndex: 'content',
      key: 'content',
      render: (content) => {
        if (typeof content === 'object') {
          return <pre>{JSON.stringify(content, null, 2)}</pre>;
        }
        return content;
      },
    },
    {
      title: '匹配规则',
      dataIndex: 'matchedRuleId',
      key: 'matchedRuleId',
      render: (ruleId) => ruleId || '-',
    },
  ];

  return (
    <Card style={{ width: '100%' }}>
      <h2>消息日志</h2>
      <Divider />
      
      <Space direction="vertical" style={{ width: '100%', marginBottom: 16 }}>
        <Space wrap>
          <Select
            placeholder="选择连接"
            style={{ width: 200 }}
            value={selectedConnectionId}
            onChange={setSelectedConnectionId}
          >
            {connections.map(conn => (
              <Option key={conn.id} value={conn.id}>
                {conn.id} ({conn.path})
              </Option>
            ))}
          </Select>
          
          <Select
            placeholder="消息类型"
            style={{ width: 120 }}
            value={messageType}
            onChange={setMessageType}
          >
            <Option value="text">文本</Option>
            <Option value="json">JSON</Option>
            <Option value="stream">流式</Option>
            <Option value="file">文件</Option>
            <Option value="binary">二进制</Option>
          </Select>
          
          <Select
            placeholder="消息方向"
            style={{ width: 150 }}
            value={messageDirection}
            onChange={setMessageDirection}
          >
            <Option value="incoming">客户端→服务器</Option>
            <Option value="outgoing">服务器→客户端</Option>
            <Option value="push">服务器推送</Option>
          </Select>
          
          <RangePicker
            style={{ width: 300 }}
            value={dateRange}
            onChange={setDateRange}
            showTime
          />
          
          <Search
            placeholder="搜索消息内容"
            style={{ width: 200 }}
            onSearch={setSearchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          
          <Button type="primary" icon={<SyncOutlined />} onClick={handleFilter}>
            筛选
          </Button>
          
          <Button icon={<ClearOutlined />} onClick={handleClearFilter}>
            清除
          </Button>
        </Space>
      </Space>
      
      {filteredMessages.length > 0 ? (
        <Table
          columns={columns}
          dataSource={filteredMessages}
          rowKey="id"
          pagination={{
            ...pagination,
            showTotal: total => `共 ${total} 条消息`,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50', '100'],
            showQuickJumper: true,
            onChange: (current, pageSize) => {
              setPagination(prev => ({
                ...prev,
                current,
                pageSize
              }));
            },
            onShowSizeChange: (current, pageSize) => {
              setPagination(prev => ({
                ...prev,
                current: 1,
                pageSize
              }));
            },
          }}
          bordered
          scroll={{ x: 800 }}
          style={{ width: '100%' }}
        />
      ) : (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <h3 style={{ color: '#999', marginBottom: 16 }}>暂无消息日志</h3>
          <p style={{ color: '#ccc' }}>
            {selectedConnectionId ? '该连接暂无消息记录' : '请选择一个连接查看消息日志'}
          </p>
        </div>
      )}
    </Card>
  );
};

export default MessageLog;
