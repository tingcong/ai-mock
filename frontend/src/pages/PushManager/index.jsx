import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Space, Form, Input, Select, Modal, message, Tabs } from 'antd';
import { PushpinOutlined, SendOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { pushApi } from '../../services/api';
import useConnectionStore from '../../stores/connectionStore';

const { Option } = Select;

const PushManager = () => {
  const [form] = Form.useForm();
  const [selectedConnectionId, setSelectedConnectionId] = useState(null);
  const [pushHistory, setPushHistory] = useState([]);
  const [pushModalVisible, setPushModalVisible] = useState(false);

  const { fetchConnections, connections } = useConnectionStore();

  useEffect(() => {
    fetchConnections();
  }, [fetchConnections]);

  const handlePushMessage = async (values) => {
    try {
      if (!selectedConnectionId) {
        message.error('请选择连接');
        return;
      }

      const messageData = {
        type: values.type,
        data: values.type === 'json' ? JSON.parse(values.data) : values.data,
        delay: values.delay || 0,
      };

      await pushApi.pushMessage(selectedConnectionId, messageData);
      message.success('消息推送成功');
      
      // 记录推送历史
      setPushHistory([
        ...pushHistory,
        {
          id: Date.now(),
          connectionId: selectedConnectionId,
          message: messageData,
          timestamp: new Date().toISOString(),
          status: 'success',
        },
      ]);
      
      setPushModalVisible(false);
      form.resetFields();
    } catch (error) {
      message.error(`推送失败: ${error.message}`);
      
      // 记录推送历史
      setPushHistory([
        ...pushHistory,
        {
          id: Date.now(),
          connectionId: selectedConnectionId,
          message: values,
          timestamp: new Date().toISOString(),
          status: 'failed',
        },
      ]);
    }
  };

  const pushHistoryColumns = [
    {
      title: '连接ID',
      dataIndex: 'connectionId',
      key: 'connectionId',
      ellipsis: true,
    },
    {
      title: '消息类型',
      dataIndex: ['message', 'type'],
      key: 'messageType',
    },
    {
      title: '消息内容',
      key: 'messageContent',
      render: (_, record) => {
        const { data } = record.message;
        return typeof data === 'object' ? JSON.stringify(data) : data;
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <span style={{ color: status === 'success' ? 'green' : 'red' }}>
          {status === 'success' ? '成功' : '失败'}
        </span>
      ),
    },
    {
      title: '推送时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      render: (time) => new Date(time).toLocaleString(),
    },
  ];

  return (
    <Card style={{ width: '100%' }}>
      <h2>推送管理</h2>
      
      <Tabs 
        defaultActiveKey="1" 
        items={[
          {
            key: '1',
            label: '手动推送',
            children: (
              <>
                <Space wrap style={{ marginBottom: 16 }}>
                  <Select
                    placeholder="选择连接"
                    style={{ width: 300 }}
                    value={selectedConnectionId}
                    onChange={setSelectedConnectionId}
                  >
                    {connections.map(conn => (
                      <Option key={conn.id} value={conn.id}>
                        {conn.id} ({conn.path})
                      </Option>
                    ))}
                  </Select>
                  <Button
                    type="primary"
                    icon={<PushpinOutlined />}
                    onClick={() => setPushModalVisible(true)}
                    disabled={!selectedConnectionId}
                  >
                    推送消息
                  </Button>
                </Space>
                
                <Card title="推送说明" style={{ marginTop: 16 }}>
                  <p>1. 选择要推送消息的连接</p>
                  <p>2. 点击"推送消息"按钮</p>
                  <p>3. 在弹出的表单中填写消息内容</p>
                  <p>4. 点击"发送"按钮完成推送</p>
                </Card>
              </>
            )
          },
          {
            key: '2',
            label: '推送历史',
            children: (
              <>
                {pushHistory.length > 0 ? (
                  <Table
                    columns={pushHistoryColumns}
                    dataSource={pushHistory}
                    rowKey="id"
                    pagination={{ pageSize: 10 }}
                    bordered
                    style={{ width: '100%' }}
                  />
                ) : (
                  <div style={{ textAlign: 'center', padding: '40px 0' }}>
                    <h3 style={{ color: '#999', marginBottom: 16 }}>暂无推送历史</h3>
                    <p style={{ color: '#ccc' }}>推送消息后，历史记录将显示在这里</p>
                  </div>
                )}
              </>
            )
          }
        ]}
      />

      {/* 推送消息模态框 */}
      <Modal
        title="推送消息"
        open={pushModalVisible}
        onCancel={() => setPushModalVisible(false)}
        footer={null}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handlePushMessage}
        >
          <Form.Item
            name="type"
            label="消息类型"
            rules={[{ required: true, message: '请选择消息类型' }]}
          >
            <Select placeholder="请选择消息类型">
              <Option value="text">文本</Option>
              <Option value="json">JSON</Option>
              <Option value="binary">二进制</Option>
            </Select>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.type !== currentValues.type}
          >
            {({ getFieldValue }) => {
              const type = getFieldValue('type');
              return (
                <Form.Item
                  name="data"
                  label="消息数据"
                  rules={[{ required: true, message: '请输入消息数据' }]}
                >
                  {type === 'json' ? (
                    <Input.TextArea
                      placeholder="请输入JSON格式数据"
                      autoSize={{ minRows: 3 }}
                      onPressEnter={(e) => e.preventDefault()}
                    />
                  ) : (
                    <Input placeholder="请输入消息数据" />
                  )}
                </Form.Item>
              );
            }}
          </Form.Item>

          <Form.Item
            name="delay"
            label="延迟推送(ms)"
          >
            <Input type="number" placeholder="请输入延迟推送时间" />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" icon={<SendOutlined />}>
                发送
              </Button>
              <Button onClick={() => setPushModalVisible(false)}>
                取消
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

export default PushManager;
