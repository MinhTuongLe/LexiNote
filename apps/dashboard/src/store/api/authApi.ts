import { dashboardApi } from './dashboardApi';
import type { AuthUser } from '../slices/authSlice';

export interface AdminSessionItem {
  id: number;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: number;
  expiresAt: number;
}

export const authApi = dashboardApi.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<
      { user: AuthUser; token: string; refreshToken?: string },
      { email: string; password: string }
    >({
      query: (credentials) => ({
        url: '/auth/login',
        method: 'POST',
        body: credentials,
      }),
    }),
    logoutServer: builder.mutation<{ message: string }, { refreshToken?: string } | void>({
      query: (body) => ({
        url: '/auth/logout',
        method: 'POST',
        body: body || {},
      }),
    }),
    forgotPassword: builder.mutation<{ message: string }, { email: string }>({
      query: (body) => ({
        url: '/auth/forgot-password',
        method: 'POST',
        body,
      }),
    }),
    resetPassword: builder.mutation<
      { message: string },
      { email: string; resetToken: string; newPassword: string }
    >({
      query: (body) => ({
        url: '/auth/reset-password',
        method: 'POST',
        body,
      }),
    }),
    changePassword: builder.mutation<
      { message: string },
      { currentPassword: string; newPassword: string }
    >({
      query: (body) => ({
        url: '/auth/change-password',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Admin'],
    }),
    getMe: builder.query<AuthUser, void>({
      query: () => '/auth/me',
      providesTags: ['Admin'],
    }),
    getMySessions: builder.query<AdminSessionItem[], void>({
      query: () => '/auth/sessions',
      providesTags: ['Admin'],
    }),
    revokeMySession: builder.mutation<{ success: boolean; message: string }, number>({
      query: (sessionId) => ({
        url: `/auth/sessions/${sessionId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Admin'],
    }),
    revokeAllMySessions: builder.mutation<{ success: boolean; revokedCount: number; message: string }, void>({
      query: () => ({
        url: '/auth/sessions',
        method: 'DELETE',
      }),
      invalidatesTags: ['Admin'],
    }),
  }),
});

export const {
  useLoginMutation,
  useLogoutServerMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useChangePasswordMutation,
  useGetMeQuery,
  useGetMySessionsQuery,
  useRevokeMySessionMutation,
  useRevokeAllMySessionsMutation,
} = authApi;
