import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { UserSettings } from '../types';

export interface User {
  id: number;
  email: string;
  fullName: string;
  avatar: string;
  settings?: UserSettings;
  isEmailVerified?: boolean;
  role?: string;
  isActive?: boolean;
  createdAt?: number;
}

interface AuthState {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isInitialized: boolean; // true after we've attempted to restore session
}

const safeStorage = {
  getItem(key: string): string | null {
    try {
      return typeof globalThis.localStorage?.getItem === 'function'
        ? globalThis.localStorage.getItem(key)
        : null;
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof globalThis.localStorage?.setItem === 'function') {
        globalThis.localStorage.setItem(key, value);
      }
    } catch {
      // Ignore storage quota or private browsing errors
    }
  },
  removeItem(key: string): void {
    try {
      if (typeof globalThis.localStorage?.removeItem === 'function') {
        globalThis.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage access errors
    }
  },
};

const loadStoredUser = (): User | null => {
  try {
    const raw = safeStorage.getItem('user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as User) : null;
  } catch {
    safeStorage.removeItem('user');
    return null;
  }
};

const initialState: AuthState = {
  user: loadStoredUser(),
  token: safeStorage.getItem('token'),
  refreshToken: safeStorage.getItem('refreshToken'),
  isAuthenticated: !!safeStorage.getItem('token'),
  isInitialized: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action: PayloadAction<{ user: User; token: string; refreshToken: string }>) => {
      const { user, token, refreshToken } = action.payload;
      state.user = user;
      state.token = token;
      state.refreshToken = refreshToken;
      state.isAuthenticated = true;
      state.isInitialized = true;
      safeStorage.setItem('token', token);
      safeStorage.setItem('refreshToken', refreshToken);
      safeStorage.setItem('user', JSON.stringify(user));
    },
    updateUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
      safeStorage.setItem('user', JSON.stringify(action.payload));
    },
    updateTokens: (state, action: PayloadAction<{ token: string; refreshToken: string }>) => {
      state.token = action.payload.token;
      state.refreshToken = action.payload.refreshToken;
      safeStorage.setItem('token', action.payload.token);
      safeStorage.setItem('refreshToken', action.payload.refreshToken);
    },
    setInitialized: (state) => {
      state.isInitialized = true;
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      state.isInitialized = true;
      safeStorage.removeItem('token');
      safeStorage.removeItem('refreshToken');
      safeStorage.removeItem('user');
      safeStorage.removeItem('lexinote_creds');
    },
  },
});

export const { setCredentials, updateUser, updateTokens, setInitialized, logout } = authSlice.actions;
export default authSlice.reducer;
