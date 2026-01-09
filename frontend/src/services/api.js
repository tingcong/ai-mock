import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3001/api',
  timeout: 10000,
});

// 配置管理API
export const configApi = {
  getAll: () => api.get('/configs'),
  getById: (id) => api.get(`/configs/${id}`),
  create: (config) => api.post('/configs', config),
  update: (id, config) => api.put(`/configs/${id}`, config),
  delete: (id) => api.delete(`/configs/${id}`),
  validate: (config) => api.post('/configs/validate', config),
};

// 连接监控API
export const connectionApi = {
  getAll: () => api.get('/connections'),
  getById: (id) => api.get(`/connections/${id}`),
  close: (id) => api.delete(`/connections/${id}`),
};

// 推送管理API
export const pushApi = {
  pushMessage: (connectionId, message) => api.post('/push', { connectionId, message }),
};

export default api;
