import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import authReducer from '../../store/authSlice';
import ProfilePage from './ProfilePage';

const mockShowAlert = vi.fn();
const mockShowConfirm = vi.fn((_title: string, _msg: string, onConfirm: () => void) => onConfirm());

const mockRevokeSession = vi.fn();
const mockRevokeOtherSessions = vi.fn();
const mockRequestEmailChange = vi.fn();
const mockConfirmEmailChange = vi.fn();

const MOCK_SESSIONS = [
  {
    id: 1,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0.0.0',
    ipAddress: '127.0.0.1',
    createdAt: 1700000000000,
    expiresAt: 1800000000000,
    isCurrent: true,
  },
  {
    id: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1',
    ipAddress: '10.0.0.5',
    createdAt: 1700000500000,
    expiresAt: 1800000500000,
    isCurrent: false,
  },
];

vi.mock('../../context/useCuteDialog', () => ({
  useCuteDialog: () => ({
    showAlert: mockShowAlert,
    showConfirm: mockShowConfirm,
  }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, defaultOrOpts?: string | { defaultValue?: string }) =>
      typeof defaultOrOpts === 'string'
        ? defaultOrOpts
        : defaultOrOpts?.defaultValue || key,
    i18n: { language: 'en' },
  }),
}));

vi.mock('../../store/apiSlice', () => ({
  apiSlice: {
    util: { resetApiState: () => ({ type: 'api/resetApiState' }) },
  },
  useUpdateProfileMutation: () => [vi.fn(), { isLoading: false }],
  useChangePasswordMutation: () => [vi.fn(), { isLoading: false }],
  useDeactivateAccountMutation: () => [vi.fn(), { isLoading: false }],
  useGetMySessionsQuery: () => ({ data: MOCK_SESSIONS, isLoading: false }),
  useRevokeSessionMutation: () => [mockRevokeSession, { isLoading: false }],
  useRevokeOtherSessionsMutation: () => [mockRevokeOtherSessions, { isLoading: false }],
  useRequestEmailChangeMutation: () => [mockRequestEmailChange, { isLoading: false }],
  useConfirmEmailChangeMutation: () => [mockConfirmEmailChange, { isLoading: false }],
}));

function renderProfile() {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user: {
          id: 1,
          email: 'alice@example.com',
          fullName: 'Alice',
          avatar: '🐰',
          settings: {},
        },
        token: 'access-token',
        refreshToken: 'refresh-token',
        isAuthenticated: true,
        isInitialized: true,
      },
    },
  });

  return {
    store,
    ...render(
      <Provider store={store}>
        <MemoryRouter>
          <ProfilePage onBack={vi.fn()} />
        </MemoryRouter>
      </Provider>,
    ),
  };
}

describe('ProfilePage security extensions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRevokeSession.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ success: true, message: 'ok' }),
    });
    mockRevokeOtherSessions.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ success: true, revokedCount: 1, keptCurrentSession: true, message: 'ok' }),
    });
    mockRequestEmailChange.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ message: 'sent', pendingEmail: 'newalice@example.com' }),
    });
    mockConfirmEmailChange.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        message: 'updated',
        token: 'fresh-access-token',
        user: {
          id: 1,
          email: 'newalice@example.com',
          fullName: 'Alice',
          avatar: '🐰',
          settings: {},
        },
      }),
    });
  });

  it('lists active sessions and allows revoking an individual session or all other devices', async () => {
    renderProfile();

    expect(screen.getByText('Chrome on Linux')).toBeTruthy();
    expect(screen.getByText('Current device')).toBeTruthy();
    expect(screen.getByText('Safari on iOS')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    await waitFor(() => expect(mockRevokeSession).toHaveBeenCalledWith(2));

    fireEvent.click(screen.getByRole('button', { name: /Sign out other devices/i }));
    await waitFor(() =>
      expect(mockRevokeOtherSessions).toHaveBeenCalledWith({ refreshToken: 'refresh-token' }),
    );
  });

  it('completes the two-step email change with OTP verification and updates Redux auth state', async () => {
    const { store } = renderProfile();

    fireEvent.click(screen.getByRole('button', { name: /Change Email/i }));

    fireEvent.change(screen.getByLabelText(/New Email Address/i), {
      target: { value: 'newalice@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/profile.current_password/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send Verification Code/i }));

    await waitFor(() =>
      expect(mockRequestEmailChange).toHaveBeenCalledWith({
        newEmail: 'newalice@example.com',
        currentPassword: 'secret123',
      }),
    );

    const otpInput = await screen.findByLabelText(/6-Digit Verification Code/i);
    fireEvent.change(otpInput, { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Email Change/i }));

    await waitFor(() =>
      expect(mockConfirmEmailChange).toHaveBeenCalledWith({
        newEmail: 'newalice@example.com',
        token: '654321',
        refreshToken: 'refresh-token',
      }),
    );
    expect(store.getState().auth.user?.email).toBe('newalice@example.com');
    expect(store.getState().auth.token).toBe('fresh-access-token');
  });
});
