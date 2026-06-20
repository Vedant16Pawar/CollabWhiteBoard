import { create } from 'zustand';
import * as api from '../services/api';

// ── Types ────────────────────────────────────────────────────────────────────

interface AuthUser {
  id: string;
  username: string;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: () => void;
  loadFromStorage: () => Promise<void>;
  clearError: () => void;
}

// ── Store ────────────────────────────────────────────────────────────────────

export const useAuthStore = create<AuthState>()((set) => ({
  token: null,
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,

  login: async (username, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api.login(username, password);
      api.setToken(res.access_token);
      set({
        token: res.access_token,
        user: res.user,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Login failed',
      });
    }
  },

  register: async (username, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api.register(username, password);
      api.setToken(res.access_token);
      set({
        token: res.access_token,
        user: res.user,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Registration failed',
      });
    }
  },

  logout: () => {
    api.clearToken();
    set({
      token: null,
      user: null,
      isAuthenticated: false,
      error: null,
    });
  },

  loadFromStorage: async () => {
    const token = api.getToken();
    if (!token) return;

    set({ isLoading: true });
    try {
      const user = await api.getMe();
      set({
        token,
        user: { id: user.id, username: user.username },
        isAuthenticated: true,
        isLoading: false,
      });
    } catch {
      // Token expired or invalid — clear it
      api.clearToken();
      set({ token: null, user: null, isAuthenticated: false, isLoading: false });
    }
  },

  clearError: () => set({ error: null }),
}));
