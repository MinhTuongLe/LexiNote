import { describe, expect, it } from 'vitest';
import authReducer, { logout, setCredentials, updateUser } from './authSlice';

describe('authSlice', () => {
  it('stores token, refreshToken, and user on setCredentials and clears on logout', () => {
    const initial = { user: null, token: null, refreshToken: null, isAuthenticated: false };
    const signedIn = authReducer(
      initial,
      setCredentials({
        user: { id: 1, email: 'admin@gmail.com', fullName: 'Admin', role: 'ADMIN' },
        token: 'access-123',
        refreshToken: 'refresh-456',
      })
    );

    expect(signedIn.isAuthenticated).toBe(true);
    expect(signedIn.token).toBe('access-123');
    expect(signedIn.refreshToken).toBe('refresh-456');

    const updated = authReducer(
      signedIn,
      updateUser({ id: 1, email: 'admin@gmail.com', fullName: 'Root Admin', role: 'ADMIN' })
    );
    expect(updated.user?.fullName).toBe('Root Admin');

    const signedOut = authReducer(updated, logout());
    expect(signedOut.isAuthenticated).toBe(false);
    expect(signedOut.token).toBeNull();
    expect(signedOut.refreshToken).toBeNull();
    expect(signedOut.user).toBeNull();
  });
});
