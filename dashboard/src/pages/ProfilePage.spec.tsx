import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../store/slices/authSlice';
import { dashboardApi } from '../store/api/dashboardApi';
import ProfilePage from './ProfilePage';
import { ToastProvider } from '@/components/ui/Toast';

const mockUpdateUser = vi.fn().mockReturnValue({ unwrap: vi.fn().mockResolvedValue({ id: 1, email: 'admin@example.com', fullName: 'Admin', avatar: null, role: 'ADMIN' }) });

vi.mock('@/store/api/usersApi', () => ({
  useUpdateUserMutation: () => [mockUpdateUser, { isLoading: false }],
}));

const MOCK_ME = {
  id: 1,
  email: 'admin@example.com',
  fullName: 'Admin',
  avatar: null,
  role: 'ADMIN',
  isActive: true,
};
const MOCK_SESSIONS: never[] = [];

vi.mock('@/store/api/authApi', () => ({
  useGetMeQuery: () => ({ data: MOCK_ME }),
  useChangePasswordMutation: () => [vi.fn(), { isLoading: false }],
  useGetMySessionsQuery: () => ({ data: MOCK_SESSIONS, isLoading: false }),
  useRevokeMySessionMutation: () => [vi.fn()],
  useRevokeAllMySessionsMutation: () => [vi.fn(), { isLoading: false }],
}));

describe('ProfilePage', () => {
  it('does not auto-insert an emoji when opening identity editor with empty avatar', () => {
    const store = configureStore({
      reducer: {
        auth: authReducer,
        [dashboardApi.reducerPath]: dashboardApi.reducer,
      },
      preloadedState: {
        auth: {
          isAuthenticated: true,
          token: 't1',
          refreshToken: 'r1',
          user: { id: 1, email: 'admin@example.com', fullName: 'Admin', avatar: null, role: 'ADMIN' },
        },
      },
      middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(dashboardApi.middleware),
    });

    render(
      <Provider store={store}>
        <ToastProvider>
          <ProfilePage />
        </ToastProvider>
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Edit Identity/i }));
    const avatarInput = screen.getByPlaceholderText(/🐰 or https:\/\//i) as HTMLInputElement;
    expect(avatarInput.value).toBe('');
  });
});
