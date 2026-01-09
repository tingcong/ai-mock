import { create } from 'zustand';
import { configApi } from '../services/api';

const useConfigStore = create((set, get) => ({
  configs: [],
  currentConfig: null,
  loading: false,
  error: null,

  fetchConfigs: async () => {
    set({ loading: true, error: null });
    try {
      const response = await configApi.getAll();
      set({ configs: response.data, loading: false });
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  fetchConfig: async (id) => {
    set({ loading: true, error: null });
    try {
      const response = await configApi.getById(id);
      set({ currentConfig: response.data, loading: false });
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  createConfig: async (config) => {
    set({ loading: true, error: null });
    try {
      const response = await configApi.create(config);
      set((state) => ({
        configs: [...state.configs, response.data],
        currentConfig: response.data,
        loading: false,
      }));
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  updateConfig: async (id, config) => {
    set({ loading: true, error: null });
    try {
      const response = await configApi.update(id, config);
      set((state) => ({
        configs: state.configs.map((c) => (c.id === id ? response.data : c)),
        currentConfig: response.data,
        loading: false,
      }));
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  deleteConfig: async (id) => {
    set({ loading: true, error: null });
    try {
      await configApi.delete(id);
      set((state) => ({
        configs: state.configs.filter((c) => c.id !== id),
        currentConfig: state.currentConfig?.id === id ? null : state.currentConfig,
        loading: false,
      }));
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  setCurrentConfig: (config) => {
    set({ currentConfig: config });
  },

  clearCurrentConfig: () => {
    set({ currentConfig: null });
  },
}));

export default useConfigStore;
