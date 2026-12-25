import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from './store/slices/authSlice';
import { dashboardApi } from './store/api/dashboardApi';
import { ProtectedRoute } from './App';

const mockUseGetMeQuery = vi.fn();

vi.mock('./store/api/authApi', () => ({
  useGetMeQuery: (...args: unknown[]) => mockUseGetMeQuery(...args),
}));

const renderWithState = (authState: {
  isAuthenticated: boolean;
  token: string | null;
  refreshToken: string | null;
  user: { id: number; email: string; fullName: string; role?: string } | null;
}) => {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      [dashboardApi.reducerPath]: dashboardApi.reducer,
    },
    preloadedState: {
      auth: authState as ReturnType<typeof authReducer>,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(dashboardApi.middleware),
  });

  return {
    store,
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/login" element={<div>Login Screen</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div>Admin Dashboard Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </Provider>
    ),
  };
};

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('preserves session and shows retry banner on 5xx / network errors', () => {
    mockUseGetMeQuery.mockReturnValue({
      data: undefined,
      isError: true,
      error: { status: 503, data: { message: 'Service Unavailable' } },
      isLoading: false,
      refetch: vi.fn(),
    });

    const { store } = renderWithState({
      isAuthenticated: true,
      token: 'valid-token',
      refreshToken: 'valid-refresh',
      user: { id: 1, email: 'admin@example.com', fullName: 'Admin', role: 'ADMIN' },
    });

    expect(screen.getByText('Admin Dashboard Content')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/connection issue/i);
    expect(store.getState().auth.isAuthenticated).toBe(true);
  });

  it('logs out and redirects to /login on 401/403', () => {
    mockUseGetMeQuery.mockReturnValue({
      data: undefined,
      isError: true,
      error: { status: 401, data: { message: 'Unauthorized' } },
      isLoading: false,
      refetch: vi.fn(),
    });

    renderWithState({
      isAuthenticated: true,
      token: 'expired-token',
      refreshToken: 'refresh-token',
      user: { id: 1, email: 'admin@example.com', fullName: 'Admin', role: 'ADMIN' },
    });

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
  });

  it('blocks access when cached user has missing role', () => {
    mockUseGetMeQuery.mockReturnValue({
      data: undefined,
      isError: false,
      error: undefined,
      isLoading: false,
      refetch: vi.fn(),
    });

    renderWithState({
      isAuthenticated: true,
      token: 'token',
      refreshToken: 'refresh',
      user: { id: 2, email: 'member@example.com', fullName: 'No Role User' },
    });

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
  });
});
