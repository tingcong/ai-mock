import React, { useEffect, useState } from 'react';
import { Card, Table, Button, Space, Tag, Modal, message } from 'antd';
import { CloseOutlined, EyeOutlined, SyncOutlined } from '@ant-design/icons';
import useConnectionStore from '../../stores/connectionStore';

const ConnectionMonitor = () => {
  const [selectedConnection, setSelectedConnection] = useState(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(null);

  const { connections, fetchConnections, closeConnection } = useConnectionStore();

  useEffect(() => {
    fetchConnections();
    if (autoRefresh) {
      const interval = setInterval(() => {
        fetchConnections();
      }, 2000);
      setRefreshInterval(interval);
    }

    return () => {
      if (refreshInterval) {
        clearInterval(refreshInterval);
      }
    };
  }, [autoRefresh, fetchConnections]);

  const handleCloseConnection = async (id) => {
    try {
      await closeConnection(id);
      message.success('连接已关闭');
    } catch (error) {
      message.error(`关闭连接失败: ${error.message}`);
    }
  };

  const handleViewDetail = (connection) => {
    setSelectedConnection(connection);
    setDetailModalVisible(true);
  };

  const columns = [
    {
      title: '连接ID',
      dataIndex: 'id',
      key: 'id',
      ellipsis: true,
    },
    {
      title: '客户端ID',
      dataIndex: 'clientId',
      key: 'clientId',
      ellipsis: true,
    },
    {
      title: '路径',
      dataIndex: 'path',
      key: 'path',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'connected' ? 'green' : 'red'}>
          {status === 'connected' ? '已连接' : '已断开'}
        </Tag>
      ),
    },
    {
      title: '连接时间',
      dataIndex: 'connectedAt',
      key: 'connectedAt',
      render: (time) => new Date(time).toLocaleString(),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EyeOutlined />} onClick={() => handleViewDetail(record)}>
            详情
          </Button>
          {record.status === 'connected' && (
            <Button type="link" danger icon={<CloseOutlined />} onClick={() => handleCloseConnection(record.id)}>
              断开
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card style={{ width: '100%' }}>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>连接监控</h2>
        <Space>
          <Button
            type="primary"
            icon={<SyncOutlined />}
            onClick={() => fetchConnections()}
          >
            刷新
          </Button>
        </Space>
      </div>

      {connections.length > 0 ? (
        <Table
          columns={columns}
          dataSource={connections}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          bordered
          style={{ width: '100%' }}
        />
      ) : (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <h3 style={{ color: '#999', marginBottom: 16 }}>暂无连接数据</h3>
          <p style={{ color: '#ccc' }}>当前没有客户端连接到WebSocket服务</p>
        </div>
      )}

      {/* 连接详情模态框 */}
      <Modal
        title="连接详情"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={null}
        width={800}
      >
        {selectedConnection && (
          <div>
            <h3>基本信息</h3>
            <Table
              columns={[
                { title: '连接ID', dataIndex: 'id' },
                { title: '客户端ID', dataIndex: 'clientId' },
                { title: '路径', dataIndex: 'path' },
                { title: '配置ID', dataIndex: 'configId' },
                { title: '状态', dataIndex: 'status', render: (status) => (
                  <Tag color={status === 'connected' ? 'green' : 'red'}>
                    {status === 'connected' ? '已连接' : '已断开'}
                  </Tag>
                )},
                { title: '连接时间', dataIndex: 'connectedAt', render: (time) => new Date(time).toLocaleString() },
                { title: '断开时间', dataIndex: 'disconnectedAt', render: (time) => time ? new Date(time).toLocaleString() : '-' },
              ]}
              dataSource={[selectedConnection]}
              rowKey="id"
              pagination={false}
              bordered
            />
          </div>
        )}
      </Modal>
    </Card>
  );
};

export default ConnectionMonitor;
