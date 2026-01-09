import React, { useState } from 'react';
import { Layout, Menu, Button, Breadcrumb } from 'antd';
import { PlusOutlined, HomeOutlined, BarChartOutlined, MessageOutlined, SettingOutlined, RocketOutlined } from '@ant-design/icons';
import ConfigList from './pages/ConfigList';
import ConfigEditor from './pages/ConfigEditor';
import ConnectionMonitor from './pages/ConnectionMonitor';
import MessageLog from './pages/MessageLog';
import PushManager from './pages/PushManager';
import TestTool from './pages/TestTool';
import useConfigStore from './stores/configStore';

const { Header, Content, Sider } = Layout;
const { SubMenu } = Menu;

function App() {
  const [collapsed, setCollapsed] = useState(false);
  const [activePage, setActivePage] = useState('configList');
  const [breadcrumbItems, setBreadcrumbItems] = useState([{ title: '配置管理' }]);

  const { setCurrentConfig } = useConfigStore();

  const handleMenuClick = (e) => {
    setActivePage(e.key);
    switch (e.key) {
      case 'configList':
        setBreadcrumbItems([{ title: '配置管理' }]);
        break;
      case 'connectionMonitor':
        setBreadcrumbItems([{ title: '连接监控' }]);
        break;
      case 'messageLog':
        setBreadcrumbItems([{ title: '消息日志' }]);
        break;
      case 'pushManager':
        setBreadcrumbItems([{ title: '推送管理' }]);
        break;
      case 'testTool':
        setBreadcrumbItems([{ title: '测试工具' }]);
        break;
      default:
        break;
    }
  };

  const handleAddConfig = () => {
    setCurrentConfig(null);
    setActivePage('configEditor');
    setBreadcrumbItems([{ title: '配置管理' }, { title: '新建配置' }]);
  };

  const handleEditConfig = (config) => {
    setCurrentConfig(config);
    setActivePage('configEditor');
    setBreadcrumbItems([{ title: '配置管理' }, { title: '编辑配置' }]);
  };

  const handleBack = () => {
    setActivePage('configList');
    setBreadcrumbItems([{ title: '配置管理' }]);
  };

  return (
    <Layout style={{ minHeight: '100vh', background: '#f0f2f5', width: '100%', flex: '1 1 auto' }}>
      <Header 
        className="header" 
        style={{ 
          background: '#fff', 
          padding: '0 24px', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.09)',
          zIndex: 10
        }}
      >
        <div className="logo" style={{ fontSize: '20px', fontWeight: 'bold', color: '#1890ff' }}>
          WebSocket Mock 平台
        </div>
      </Header>
      <Layout style={{ marginTop: 24, marginBottom: 24, display: 'flex' }}>
        <Sider 
          collapsible 
          collapsed={collapsed} 
          onCollapse={setCollapsed}
          style={{
            background: '#001529',
            borderRadius: 8,
            margin: '0 12px',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.09)',
            flexShrink: 0
          }}
        >
          <Menu 
            theme="dark" 
            defaultSelectedKeys={['configList']} 
            mode="inline" 
            onClick={handleMenuClick}
            style={{ background: 'transparent' }}
            items={[
              {
                key: 'configList',
                icon: <HomeOutlined />,
                label: '配置管理'
              },
              {
                key: 'connectionMonitor',
                icon: <BarChartOutlined />,
                label: '连接监控'
              },
              {
                key: 'messageLog',
                icon: <MessageOutlined />,
                label: '消息日志'
              },
              {
                key: 'pushManager',
                icon: <RocketOutlined />,
                label: '推送管理'
              },
              {
                key: 'testTool',
                icon: <SettingOutlined />,
                label: '测试工具'
              }
            ]}
          >
          </Menu>
        </Sider>
        <Content
          style={{
            background: '#fff',
            padding: 24,
            margin: '0 12px 0 0',
            minHeight: 500,
            borderRadius: 8,
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.09)',
            flex: 1
          }}
        >
            <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 16, borderBottom: '1px solid #f0f0f0' }}>
              <Breadcrumb 
                items={breadcrumbItems.map((item, index) => ({
                  key: index,
                  title: <span style={{ fontSize: 14, fontWeight: 500 }}>{item.title}</span>
                }))}
              />
              {activePage === 'configList' && (
                <Button 
                  type="primary" 
                  icon={<PlusOutlined />} 
                  onClick={handleAddConfig}
                  size="large"
                >
                  新建配置
                </Button>
              )}
            </div>
            {activePage === 'configList' && <ConfigList onEdit={handleEditConfig} />}
            {activePage === 'configEditor' && <ConfigEditor onBack={handleBack} />}
            {activePage === 'connectionMonitor' && <ConnectionMonitor />}
            {activePage === 'messageLog' && <MessageLog />}
            {activePage === 'pushManager' && <PushManager />}
            {activePage === 'testTool' && <TestTool />}
          </Content>
      </Layout>
    </Layout>
  );
}

export default App;
