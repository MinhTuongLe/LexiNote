import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  avatar?: string | null;
  role?: string;
  isActive?: boolean;
  isEmailVerified?: boolean;
  [key: string]: unknown;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
}

const getSafeStorage = (): Storage | null => {
  try {
    if (typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.getItem === 'function') {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
};

const readStoredUser = (): AuthUser | null => {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem('admin_user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AuthUser) : null;
  } catch {
    storage.removeItem('admin_user');
    return null;
  }
};

const readStoredString = (key: string): string | null => {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
};

const storedToken = readStoredString('admin_token');

const initialState: AuthState = {
  user: readStoredUser(),
  token: storedToken,
  refreshToken: readStoredString('admin_refresh_token'),
  isAuthenticated: !!storedToken,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{ user: AuthUser; token: string; refreshToken?: string | null }>
    ) => {
      const { user, token, refreshToken } = action.payload;
      state.user = user;
      state.token = token;
      if (refreshToken !== undefined) {
        state.refreshToken = refreshToken;
      }
      state.isAuthenticated = true;

      const storage = getSafeStorage();
      if (storage) {
        storage.setItem('admin_token', token);
        storage.setItem('admin_user', JSON.stringify(user));
        if (refreshToken) {
          storage.setItem('admin_refresh_token', refreshToken);
        } else if (refreshToken === null) {
          storage.removeItem('admin_refresh_token');
        }
      }
    },
    updateUser: (state, action: PayloadAction<AuthUser>) => {
      state.user = action.payload;
      const storage = getSafeStorage();
      if (storage) {
        storage.setItem('admin_user', JSON.stringify(action.payload));
      }
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      const storage = getSafeStorage();
      if (storage) {
        storage.removeItem('admin_token');
        storage.removeItem('admin_user');
        storage.removeItem('admin_refresh_token');
      }
    },
  },
});

export const { setCredentials, updateUser, logout } = authSlice.actions;
export default authSlice.reducer;
