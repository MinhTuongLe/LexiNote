import { describe, expect, it, vi } from 'vitest';
import type { BaseQueryApi, BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { createBaseQueryWithReauth, dashboardApi } from './dashboardApi';
import { logout, setCredentials } from '../slices/authSlice';

describe('baseQueryWithReauth', () => {
  it('retries directly without double-refresh when token was already rotated by another request', async () => {
    const state = {
      auth: {
        token: 'token-1' as string | null,
        refreshToken: 'refresh-1' as string | null,
      },
    };

    const dispatch = vi.fn((action: unknown) => {
      if (setCredentials.match(action)) {
        state.auth.token = action.payload.token;
        state.auth.refreshToken = action.payload.refreshToken ?? state.auth.refreshToken;
      } else if (logout.match(action)) {
        state.auth.token = null;
        state.auth.refreshToken = null;
      }
      return action;
    });

    const api = {
      getState: () => state,
      dispatch,
    } as unknown as BaseQueryApi;

    let releaseSecondInitialCall!: () => void;
    const secondInitialGate = new Promise<void>((resolve) => {
      releaseSecondInitialCall = resolve;
    });

    let refreshCalls = 0;
    const rawBaseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = vi.fn(
      async (args) => {
        const url = typeof args === 'string' ? args : args.url;
        if (url === '/auth/refresh') {
          refreshCalls += 1;
          return {
            data: {
              user: { id: 1, email: 'admin@example.com', fullName: 'Admin', role: 'ADMIN' },
              token: 'token-2',
              refreshToken: 'refresh-2',
            },
          };
        }

        if (url === '/slow-endpoint' && state.auth.token === 'token-1') {
          await secondInitialGate;
          return { error: { status: 401, data: { message: 'Unauthorized' } } };
        }

        if (state.auth.token === 'token-1') {
          return { error: { status: 401, data: { message: 'Unauthorized' } } };
        }

        return { data: { ok: true, url, token: state.auth.token } };
      },
    );

    const baseQueryWithReauth = createBaseQueryWithReauth(rawBaseQuery);

    // Start both requests while token is still token-1
    const reqA = baseQueryWithReauth('/fast-endpoint', api, {});
    const reqB = baseQueryWithReauth('/slow-endpoint', api, {});

    const resA = await reqA;
    expect(resA.data).toEqual({ ok: true, url: '/fast-endpoint', token: 'token-2' });
    expect(refreshCalls).toBe(1);

    // Now release reqB's initial 401 after reqA already refreshed and cleared refreshPromise
    releaseSecondInitialCall();
    const resB = await reqB;

    expect(resB.data).toEqual({ ok: true, url: '/slow-endpoint', token: 'token-2' });
    expect(refreshCalls).toBe(1);
    expect(dispatch).not.toHaveBeenCalledWith(logout());
  });

  it('bypasses reauth for /auth/logout', async () => {
    const state = {
      auth: { token: 'token-1', refreshToken: 'refresh-1' },
    };
    const dispatch = vi.fn();
    const api = { getState: () => state, dispatch } as unknown as BaseQueryApi;

    const rawBaseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = vi.fn(
      async () => ({ error: { status: 401, data: { message: 'Unauthorized' } } }),
    );

    const baseQueryWithReauth = createBaseQueryWithReauth(rawBaseQuery);
    const result = await baseQueryWithReauth({ url: '/auth/logout', method: 'POST' }, api, {});

    expect(result.error?.status).toBe(401);
    expect(rawBaseQuery).toHaveBeenCalledTimes(1);
    expect(dispatch).not.toHaveBeenCalledWith(logout());
    expect(dispatch).not.toHaveBeenCalledWith(dashboardApi.util.resetApiState());
  });

  it('logs out and resets api state when refresh fails', async () => {
    const state = {
      auth: { token: 'token-1', refreshToken: 'refresh-1' },
    };
    const dispatch = vi.fn();
    const api = { getState: () => state, dispatch } as unknown as BaseQueryApi;

    const rawBaseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = vi.fn(
      async (args) => {
        const url = typeof args === 'string' ? args : args.url;
        if (url === '/auth/refresh') {
          return { error: { status: 401, data: { message: 'Invalid refresh token' } } };
        }
        return { error: { status: 401, data: { message: 'Unauthorized' } } };
      },
    );

    const baseQueryWithReauth = createBaseQueryWithReauth(rawBaseQuery);
    await baseQueryWithReauth('/users', api, {});

    expect(dispatch).toHaveBeenCalledWith(logout());
    expect(dispatch).toHaveBeenCalledWith(dashboardApi.util.resetApiState());
  });
});
