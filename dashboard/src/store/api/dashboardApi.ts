import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { logout, setCredentials, type AuthUser } from '../slices/authSlice';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:1337/api/v1/dashboard';

const getAcceptLanguage = (): string => {
  try {
    if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') {
      return 'en';
    }
    const settings = localStorage.getItem('lexi_settings');
    const lang = settings ? String(JSON.parse(settings)?.lang || '').toLowerCase() : 'en';
    return lang === 'vi' || lang === 'vn' ? 'vi' : 'en';
  } catch {
    return 'en';
  }
};

const baseQuery = fetchBaseQuery({
  baseUrl: BASE_URL,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as { auth?: { token?: string | null } }).auth?.token;
    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }

    headers.set('accept-language', getAcceptLanguage());
    return headers;
  },
});

const getRequestUrl = (args: string | FetchArgs): string =>
  typeof args === 'string' ? args : args.url;

type AuthStateShape = {
  auth?: {
    token?: string | null;
    refreshToken?: string | null;
  };
};

export const createBaseQueryWithReauth = (
  rawBaseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError>,
): BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> => {
  let refreshPromise: Promise<boolean> | null = null;

  return async (args, api, extraOptions) => {
    const tokenUsed = (api.getState() as AuthStateShape).auth?.token ?? null;
    let result = await rawBaseQuery(args, api, extraOptions);
    const url = getRequestUrl(args);
    const isAuthBypassRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/logout') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/forgot-password') ||
      url.includes('/auth/reset-password');

    if (result.error && result.error.status === 401 && !isAuthBypassRoute) {
      const latestState = api.getState() as AuthStateShape;
      const latestToken = latestState.auth?.token ?? null;
      if (latestToken && latestToken !== tokenUsed) {
        result = await rawBaseQuery(args, api, extraOptions);
        return result;
      }

      const currentRefreshToken = latestState.auth?.refreshToken;

      if (currentRefreshToken) {
        if (!refreshPromise) {
          refreshPromise = (async () => {
            try {
              const refreshResult = await rawBaseQuery(
                {
                  url: '/auth/refresh',
                  method: 'POST',
                  body: { refreshToken: currentRefreshToken },
                },
                api,
                extraOptions
              );

              if (refreshResult.data && typeof refreshResult.data === 'object') {
                const data = refreshResult.data as {
                  user?: AuthUser;
                  token?: string;
                  refreshToken?: string;
                };
                if (data.user && data.token) {
                  api.dispatch(
                    setCredentials({
                      user: data.user,
                      token: data.token,
                      refreshToken: data.refreshToken ?? currentRefreshToken,
                    })
                  );
                  return true;
                }
              }
              return false;
            } finally {
              refreshPromise = null;
            }
          })();
        }

        const refreshed = await refreshPromise;
        if (refreshed) {
          result = await rawBaseQuery(args, api, extraOptions);
          return result;
        }
      }

      // Session expired or refresh failed: logout and clear sensitive cached admin data
      api.dispatch(logout());
      api.dispatch(dashboardApi.util.resetApiState());
    }

    return result;
  };
};

const baseQueryWithReauth = createBaseQueryWithReauth(baseQuery);

export const dashboardApi = createApi({
  reducerPath: 'dashboardApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Stats', 'Users', 'Words', 'Config', 'Admin', 'AuditLogs', 'Health', 'Decks'],
  endpoints: () => ({}),
});
