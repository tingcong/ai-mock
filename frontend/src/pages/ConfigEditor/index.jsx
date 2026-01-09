import React, { useState, useEffect } from 'react';
import { Card, Form, Input, Button, Select, Table, Modal, message, Tabs, Space, Checkbox } from 'antd';
import { PlusOutlined, DeleteOutlined, SaveOutlined, LeftOutlined } from '@ant-design/icons';
import useConfigStore from '../../stores/configStore';

const { Option } = Select;


const ConfigEditor = ({ onBack }) => {
  const [form] = Form.useForm();
  const [rules, setRules] = useState([]);
  const [pushMessages, setPushMessages] = useState([]);
  const [ruleModalVisible, setRuleModalVisible] = useState(false);
  const [pushModalVisible, setPushModalVisible] = useState(false);
  const [editingRuleIndex, setEditingRuleIndex] = useState(null);
  const [editingPushIndex, setEditingPushIndex] = useState(null);
  const [ruleForm] = Form.useForm();
  const [pushForm] = Form.useForm();

  const { currentConfig, createConfig, updateConfig, setCurrentConfig } = useConfigStore();

  useEffect(() => {
    if (currentConfig) {
      form.setFieldsValue({
        name: currentConfig.name,
        description: currentConfig.description,
        path: currentConfig.path,
        pathType: currentConfig.pathType || 'exact',
        handshakeStatus: currentConfig.handshake.status,
      });
      setRules(currentConfig.rules || []);
      setPushMessages(currentConfig.push_messages || []);
    } else {
      form.resetFields();
      setRules([]);
      setPushMessages([]);
    }
  }, [currentConfig, form]);

  const handleSave = async (values) => {
    try {
      const config = {
        name: values.name,
        description: values.description,
        path: values.path,
        pathType: values.pathType,
        handshake: {
          status: values.handshakeStatus,
        },
        rules,
        push_messages: pushMessages,
      };

      if (currentConfig) {
        await updateConfig(currentConfig.id, config);
        message.success('配置更新成功');
      } else {
        await createConfig(config);
        message.success('配置创建成功');
      }
      onBack();
    } catch (error) {
      message.error(`保存失败: ${error.message}`);
    }
  };

  const handleAddRule = () => {
    setEditingRuleIndex(null);
    ruleForm.resetFields();
    setRuleModalVisible(true);
  };

  const handleEditRule = (index) => {
    setEditingRuleIndex(index);
    ruleForm.setFieldsValue(rules[index]);
    setRuleModalVisible(true);
  };

  const handleDeleteRule = (index) => {
    const newRules = [...rules];
    newRules.splice(index, 1);
    setRules(newRules);
  };

  const handleSaveRule = (values) => {
    const newRules = [...rules];
    if (editingRuleIndex !== null) {
      newRules[editingRuleIndex] = { ...values, key: newRules[editingRuleIndex].key };
    } else {
      newRules.push({ ...values, key: `rule-${Date.now()}-${Math.random().toString(36).substr(2, 9)}` });
    }
    setRules(newRules);
    setRuleModalVisible(false);
    ruleForm.resetFields();
  };

  const handleAddPushMessage = () => {
    setEditingPushIndex(null);
    pushForm.resetFields();
    setPushModalVisible(true);
  };

  const handleEditPushMessage = (index) => {
    setEditingPushIndex(index);
    pushForm.setFieldsValue(pushMessages[index]);
    setPushModalVisible(true);
  };

  const handleDeletePushMessage = (index) => {
    const newPushMessages = [...pushMessages];
    newPushMessages.splice(index, 1);
    setPushMessages(newPushMessages);
  };

  const handleSavePushMessage = (values) => {
    const newPushMessages = [...pushMessages];
    if (editingPushIndex !== null) {
      newPushMessages[editingPushIndex] = { ...values, key: newPushMessages[editingPushIndex].key };
    } else {
      newPushMessages.push({ ...values, key: `push-${Date.now()}-${Math.random().toString(36).substr(2, 9)}` });
    }
    setPushMessages(newPushMessages);
    setPushModalVisible(false);
    pushForm.resetFields();
  };

  const ruleColumns = [
    {
      title: '匹配类型',
      dataIndex: ['match', 'type'],
      key: 'match.type',
    },
    {
      title: '匹配规则',
      key: 'matchRule',
      render: (_, record) => {
        const { match } = record;
        if (match.type === 'text') {
          return `包含: ${match.contains}`;
        } else if (match.type === 'json') {
          return `${match.field} = ${match.equals}`;
        }
        return '';
      },
    },
    {
      title: '响应类型',
      dataIndex: ['response', 'type'],
      key: 'response.type',
    },
    {
      title: '响应数据',
      key: 'responseData',
      render: (_, record) => {
        const { data } = record.response;
        return typeof data === 'object' ? JSON.stringify(data) : data;
      },
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record, index) => (
        <Space>
          <Button type="link" onClick={() => handleEditRule(index)}>编辑</Button>
          <Button type="link" danger onClick={() => handleDeleteRule(index)}>删除</Button>
        </Space>
      ),
    },
  ];

  const pushColumns = [
    {
      title: '消息类型',
      dataIndex: 'type',
      key: 'type',
    },
    {
      title: '消息数据',
      key: 'data',
      render: (_, record) => {
        return typeof record.data === 'object' ? JSON.stringify(record.data) : record.data;
      },
    },
    {
      title: '延迟(ms)',
      dataIndex: 'delay',
      key: 'delay',
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record, index) => (
        <Space>
          <Button type="link" onClick={() => handleEditPushMessage(index)}>编辑</Button>
          <Button type="link" danger onClick={() => handleDeletePushMessage(index)}>删除</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card>
      <Space style={{ marginBottom: 20 }}>
        <Button icon={<LeftOutlined />} onClick={onBack}>返回</Button>
        <h2>{currentConfig ? '编辑配置' : '新建配置'}</h2>
      </Space>
      
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSave}
      >
        <Form.Item
          name="name"
          label="配置名称"
          rules={[{ required: true, message: '请输入配置名称' }]}
        >
          <Input placeholder="请输入配置名称" />
        </Form.Item>

        <Form.Item
          name="description"
          label="配置描述"
        >
          <Input.TextArea placeholder="请输入配置描述" />
        </Form.Item>

        <Form.Item
          name="path"
          label="WebSocket路径"
          rules={[{ required: true, message: '请输入WebSocket路径' }]}
        >
          <Input placeholder="如: /chat 或 ^/chat/.*" />
        </Form.Item>

        <Form.Item
          name="pathType"
          label="路径匹配类型"
          rules={[{ required: true, message: '请选择路径匹配类型' }]}
        >
          <Select placeholder="请选择路径匹配类型">
            <Option value="exact">精确匹配</Option>
            <Option value="regex">正则匹配</Option>
          </Select>
        </Form.Item>

        <Form.Item
          name="handshakeStatus"
          label="握手状态码"
          rules={[{ required: true, message: '请选择握手状态码' }]}
        >
          <Select placeholder="请选择握手状态码">
            <Option value={101}>101 Switching Protocols</Option>
            <Option value={400}>400 Bad Request</Option>
            <Option value={401}>401 Unauthorized</Option>
            <Option value={403}>403 Forbidden</Option>
            <Option value={404}>404 Not Found</Option>
          </Select>
        </Form.Item>

        <Tabs 
          defaultActiveKey="1" 
          items={[
            {
              key: '1',
              label: '消息规则',
              children: (
                <>
                  <Space style={{ marginBottom: 16 }}>
                    <Button type="primary" icon={<PlusOutlined />} onClick={handleAddRule}>
                      添加规则
                    </Button>
                  </Space>
                  <Table
                    columns={ruleColumns}
                    dataSource={rules}
                    rowKey="key"
                    pagination={false}
                    bordered
                  />
                </>
              )
            },
            {
              key: '2',
              label: '主动推送',
              children: (
                <>
                  <Space style={{ marginBottom: 16 }}>
                    <Button type="primary" icon={<PlusOutlined />} onClick={handleAddPushMessage}>
                      添加推送消息
                    </Button>
                  </Space>
                  <Table
                    columns={pushColumns}
                    dataSource={pushMessages}
                    rowKey="key"
                    pagination={false}
                    bordered
                  />
                </>
              )
            }
          ]}
        />

        <Form.Item style={{ marginTop: 24 }}>
          <Space>
            <Button type="primary" htmlType="submit" icon={<SaveOutlined />}>
              保存配置
            </Button>
            <Button onClick={onBack}>
              取消
            </Button>
          </Space>
        </Form.Item>
      </Form>

      {/* 规则编辑模态框 */}
      <Modal
        title={editingRuleIndex !== null ? '编辑规则' : '添加规则'}
        open={ruleModalVisible}
        onCancel={() => setRuleModalVisible(false)}
        footer={null}
      >
        <Form
          form={ruleForm}
          layout="vertical"
          onFinish={handleSaveRule}
        >
          <Form.Item
            name={['match', 'type']}
            label="匹配类型"
            rules={[{ required: true, message: '请选择匹配类型' }]}
          >
            <Select placeholder="请选择匹配类型">
              <Option value="text">文本</Option>
              <Option value="json">JSON</Option>
              <Option value="stream">流式</Option>
              <Option value="file">文件</Option>
            </Select>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.match?.type !== currentValues.match?.type}
          >
            {({ getFieldValue }) => {
              const type = getFieldValue(['match', 'type']);
              if (type === 'text') {
                return (
                  <Form.Item
                    name={['match', 'contains']}
                    label="包含文本"
                    rules={[{ required: true, message: '请输入包含文本' }]}
                  >
                    <Input placeholder="请输入包含文本" />
                  </Form.Item>
                );
              } else if (type === 'json') {
                return (
                  <>
                    <Form.Item
                      name={['match', 'field']}
                      label="字段路径"
                      rules={[{ required: true, message: '请输入字段路径' }]}
                    >
                      <Input placeholder="如: action" />
                    </Form.Item>
                    <Form.Item
                      name={['match', 'equals']}
                      label="字段值"
                      rules={[{ required: true, message: '请输入字段值' }]}
                    >
                      <Input placeholder="如: subscribe" />
                    </Form.Item>
                  </>
                );
              } else if (type === 'stream') {
                return (
                  <Form.Item
                    name={['match', 'contains']}
                    label="包含内容"
                    rules={[{ required: true, message: '请输入包含内容' }]}
                  >
                    <Input placeholder="请输入要匹配的流式数据内容" />
                  </Form.Item>
                );
              } else if (type === 'file') {
                return (
                  <Form.Item
                    name={['match', 'contains']}
                    label="包含内容"
                    rules={[{ required: true, message: '请输入包含内容' }]}
                  >
                    <Input placeholder="请输入十六进制包含内容" />
                  </Form.Item>
                );
              }
              return null;
            }}
          </Form.Item>

          <Form.Item
            name={['response', 'type']}
            label="响应类型"
            rules={[{ required: true, message: '请选择响应类型' }]}
          >
            <Select placeholder="请选择响应类型">
              <Option value="text">文本</Option>
              <Option value="json">JSON</Option>
              <Option value="stream">流式</Option>
              <Option value="file">文件</Option>
            </Select>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.response?.type !== currentValues.response?.type}
          >
            {({ getFieldValue, setFieldsValue }) => {
              const type = getFieldValue(['response', 'type']);
              
              // 处理文件上传
              const handleFileUpload = (e) => {
                const file = e.target.files[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onload = (event) => {
                    try {
                      // 使用原生JavaScript转换，不依赖Buffer
                      const arrayBuffer = event.target.result;
                      const uint8Array = new Uint8Array(arrayBuffer);
                      let hexString = '';
                      for (let i = 0; i < uint8Array.length; i++) {
                        const hex = uint8Array[i].toString(16).padStart(2, '0');
                        hexString += hex;
                      }
                      // 设置响应数据字段
                      setFieldsValue({ 'response.data': hexString });
                      message.success(`文件 ${file.name} 上传成功，已转换为十六进制字符串`);
                    } catch (error) {
                      console.error('文件转换失败:', error);
                      message.error('文件转换失败，请重试');
                    }
                  };
                  reader.onerror = () => {
                    message.error('文件上传失败');
                  };
                  reader.readAsArrayBuffer(file);
                }
              };
              
              return (
                <>
                  <Form.Item
                    name={['response', 'data']}
                    label={type === 'file' ? '文件数据' : '响应数据'}
                    rules={[{ required: true, message: type === 'file' ? '请上传文件或输入十六进制数据' : '请输入响应数据' }]}
                  >
                    {type === 'json' ? (
                      <Input.TextArea
                        placeholder="请输入JSON格式数据"
                        autoSize={{ minRows: 3 }}
                        onPressEnter={(e) => e.preventDefault()}
                      />
                    ) : (
                      <>
                        {type === 'file' && (
                          <div style={{ marginBottom: 10 }}>
                            <input
                              type="file"
                              onChange={handleFileUpload}
                              style={{ marginRight: 10 }}
                            />
                            <span style={{ color: '#999', fontSize: 12 }}>或直接输入十六进制字符串</span>
                          </div>
                        )}
                        <Input 
                          placeholder={type === 'file' ? '请输入十六进制文件数据' : '请输入响应数据'} 
                        />
                      </>
                    )}
                  </Form.Item>
                </>
              );
            }}
          </Form.Item>

          <Form.Item
            name={['response', 'delay']}
            label="响应延迟(ms)"
          >
            <Input type="number" placeholder="请输入响应延迟" />
          </Form.Item>
          
          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.response?.type !== currentValues.response?.type}
          >
            {({ getFieldValue }) => {
              const type = getFieldValue(['response', 'type']);
              if (type === 'stream') {
                return (
                  <Form.Item
                    name={['response', 'interval']}
                    label="流消息间隔(ms)"
                    rules={[{ required: false, message: '请输入流消息间隔' }]}
                  >
                    <Input type="number" placeholder="请输入每条流消息之间的间隔，默认100ms" />
                  </Form.Item>
                );
              }
              return null;
            }}
          </Form.Item>
          
          <Form.Item
            name="mutuallyExclusive"
            label="互斥规则"
            valuePropName="checked"
          >
            <Checkbox>与其他规则互斥，匹配后中止其他规则执行</Checkbox>
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                保存
              </Button>
              <Button onClick={() => setRuleModalVisible(false)}>
                取消
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 推送消息编辑模态框 */}
      <Modal
        title={editingPushIndex !== null ? '编辑推送消息' : '添加推送消息'}
        open={pushModalVisible}
        onCancel={() => setPushModalVisible(false)}
        footer={null}
      >
        <Form
          form={pushForm}
          layout="vertical"
          onFinish={handleSavePushMessage}
        >
          <Form.Item
            name="type"
            label="消息类型"
            rules={[{ required: true, message: '请选择消息类型' }]}
          >
            <Select placeholder="请选择消息类型">
              <Option value="text">文本</Option>
              <Option value="json">JSON</Option>
              <Option value="stream">流式</Option>
              <Option value="file">文件</Option>
            </Select>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.type !== currentValues.type}
          >
            {({ getFieldValue, setFieldsValue }) => {
              const type = getFieldValue('type');
              
              // 处理文件上传
              const handleFileUpload = (e) => {
                const file = e.target.files[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onload = (event) => {
                    try {
                      // 使用原生JavaScript转换，不依赖Buffer
                      const arrayBuffer = event.target.result;
                      const uint8Array = new Uint8Array(arrayBuffer);
                      let hexString = '';
                      for (let i = 0; i < uint8Array.length; i++) {
                        const hex = uint8Array[i].toString(16).padStart(2, '0');
                        hexString += hex;
                      }
                      // 设置推送消息数据字段
                      setFieldsValue({ data: hexString });
                      message.success(`文件 ${file.name} 上传成功，已转换为十六进制字符串`);
                    } catch (error) {
                      console.error('文件转换失败:', error);
                      message.error('文件转换失败，请重试');
                    }
                  };
                  reader.onerror = () => {
                    message.error('文件上传失败');
                  };
                  reader.readAsArrayBuffer(file);
                }
              };
              
              return (
                <>
                  <Form.Item
                    name="data"
                    label={type === 'file' ? '文件数据' : '消息数据'}
                    rules={[{ required: true, message: type === 'file' ? '请上传文件或输入十六进制数据' : '请输入消息数据' }]}
                  >
                    {type === 'json' ? (
                      <Input.TextArea
                        placeholder="请输入JSON格式数据"
                        autoSize={{ minRows: 3 }}
                        onPressEnter={(e) => e.preventDefault()}
                      />
                    ) : (
                      <>
                        {type === 'file' && (
                          <div style={{ marginBottom: 10 }}>
                            <input
                              type="file"
                              onChange={handleFileUpload}
                              style={{ marginRight: 10 }}
                            />
                            <span style={{ color: '#999', fontSize: 12 }}>或直接输入十六进制字符串</span>
                          </div>
                        )}
                        <Input 
                          placeholder={type === 'file' ? '请输入十六进制文件数据' : '请输入消息数据'} 
                        />
                      </>
                    )}
                  </Form.Item>
                </>
              );
            }}
          </Form.Item>

          <Form.Item
            name="delay"
            label="延迟推送(ms)"
          >
            <Input type="number" placeholder="请输入延迟推送时间" />
          </Form.Item>
          
          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.type !== currentValues.type}
          >
            {({ getFieldValue }) => {
              const type = getFieldValue('type');
              if (type === 'stream') {
                return (
                  <Form.Item
                    name="streamInterval"
                    label="流消息间隔(ms)"
                    rules={[{ required: false, message: '请输入流消息间隔' }]}
                  >
                    <Input type="number" placeholder="请输入每条流消息之间的间隔，默认100ms" />
                  </Form.Item>
                );
              }
              return null;
            }}
          </Form.Item>

          <Form.Item
            name="interval"
            label="定时推送间隔(ms)"
          >
            <Input type="number" placeholder="请输入定时推送间隔" />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                保存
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

export default ConfigEditor;
