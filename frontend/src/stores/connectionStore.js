import { create } from 'zustand';
import { connectionApi } from '../services/api';

const useConnectionStore = create((set, get) => ({
  connections: [],
  selectedConnection: null,
  loading: false,
  error: null,

  fetchConnections: async () => {
    set({ loading: true, error: null });
    try {
      const response = await connectionApi.getAll();
      set({ connections: response.data, loading: false });
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  fetchConnection: async (id) => {
    set({ loading: true, error: null });
    try {
      const response = await connectionApi.getById(id);
      set({ selectedConnection: response.data, loading: false });
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  closeConnection: async (id) => {
    set({ loading: true, error: null });
    try {
      await connectionApi.close(id);
      set((state) => ({
        connections: state.connections.map((conn) =>
          conn.id === id ? { ...conn, status: 'disconnected' } : conn
        ),
        selectedConnection: state.selectedConnection?.id === id ? null : state.selectedConnection,
        loading: false,
      }));
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  setSelectedConnection: (connection) => {
    set({ selectedConnection: connection });
  },

  clearSelectedConnection: () => {
    set({ selectedConnection: null });
  },
}));

export default useConnectionStore;
