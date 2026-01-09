import React, { useEffect } from 'react';
import { Card, Table, Button, Space, message, Popconfirm } from 'antd';
import { EditOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons';
import useConfigStore from '../../stores/configStore';

const ConfigList = ({ onEdit }) => {
  const { configs, fetchConfigs, deleteConfig, loading } = useConfigStore();

  useEffect(() => {
    fetchConfigs();
  }, [fetchConfigs]);

  const handleDelete = async (id) => {
    try {
      await deleteConfig(id);
      message.success('配置删除成功');
    } catch (error) {
      message.error(`删除失败: ${error.message}`);
    }
  };

  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '路径',
      dataIndex: 'path',
      key: 'path',
    },
    {
      title: '规则数量',
      dataIndex: 'rules',
      key: 'rulesCount',
      render: (rules) => rules?.length || 0,
    },
    {
      title: '推送消息数',
      dataIndex: 'push_messages',
      key: 'pushMessagesCount',
      render: (pushMessages) => pushMessages?.length || 0,
    },
    {title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (time) => {
        if (!time) return '-';
        const date = new Date(time);
        return isNaN(date.getTime()) ? '-' : date.toLocaleString();
      },
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: (time) => {
        if (!time) return '-';
        const date = new Date(time);
        return isNaN(date.getTime()) ? '-' : date.toLocaleString();
      },
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => onEdit(record)}>
            编辑
          </Button>
          <Popconfirm
            title="确定要删除该配置吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card style={{ width: '100%' }}>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          icon={<ReloadOutlined />}
          onClick={fetchConfigs}
          loading={loading}
        >
          刷新
        </Button>
      </div>
      {configs.length > 0 ? (
        <Table
          columns={columns}
          dataSource={configs}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          loading={loading}
          bordered
          style={{ width: '100%' }}
        />
      ) : (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <h3 style={{ color: '#999', marginBottom: 16 }}>暂无配置数据</h3>
          <p style={{ color: '#ccc' }}>点击右上角"新建配置"按钮创建您的第一个WebSocket配置</p>
        </div>
      )}
    </Card>
  );
};

export default ConfigList;
