import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import type { Word, CreateWordDTO, Review, PaginatedResponse, DashboardStats, StudyStats, SettingsData, UserSettings, UpdateSettingsPayload, ImportedWord, LeaderboardEntry, GameType, LeaderboardQuery, AiExtractResponse, AiLookupResponse, AiModel, AiProvider, TestAiKeyResponse, VocabularyDeck, VocabularyDeckSummary, UserProfile, NotificationItem, NotificationsListResponse, PushConfigResponse, PushSubscriptionItem, SendTestNotificationResponse } from '../types';
import { logout, updateTokens, updateUser } from './authSlice';
import type { User } from './authSlice';
import type { RootState } from './index';
import i18n from '../i18n';
import {
  beginSlowRequestWatch,
  forceServerWakeBanner,
  isColdStartTransientError,
  isIdempotentGetRequest,
} from '../utils/serverWake';

// Base query with auth header
const rawBaseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_API_URL || 'http://localhost:1337/api/v1/client',
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.token;
    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }
    const language = i18n.language || 'en';
    headers.set('Accept-Language', language);
    return headers;
  },
});

// Mutex to prevent concurrent 401 responses from triggering parallel /auth/refresh calls
let refreshPromise: Promise<boolean> | null = null;

const PUBLIC_AUTH_ROUTES = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-email',
  '/auth/resend-verification',
];

const isPublicAuthUrl = (args: string | FetchArgs): boolean => {
  const rawUrl = typeof args === 'string' ? args : args.url;
  const pathname = rawUrl.split('?')[0];
  return PUBLIC_AUTH_ROUTES.includes(pathname);
};

// Wrapper: track slow Render cold-start, safe single GET retry, 401 refresh mutex, and system error handling
const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions
) => {
  const stopSlowWatch = beginSlowRequestWatch();
  let result: Awaited<ReturnType<typeof rawBaseQuery>>;
  try {
    result = await rawBaseQuery(args, api, extraOptions);

    // Safe single auto-retry for idempotent GET requests when Render Free Tier is waking up
    if (
      result.error &&
      isIdempotentGetRequest(args) &&
      isColdStartTransientError(result.error)
    ) {
      const releaseBanner = forceServerWakeBanner();
      try {
        await new Promise((resolve) => window.setTimeout(resolve, 2000));
        result = await rawBaseQuery(args, api, extraOptions);
      } finally {
        releaseBanner();
      }
    }
  } finally {
    stopSlowWatch();
  }

  if (result.error) {
    // Handle 401 Unauthorized -> Refresh Token Flow (skip public auth routes like /auth/login)
    if (result.error.status === 401 && !isPublicAuthUrl(args)) {
      const refreshToken = (api.getState() as RootState).auth.refreshToken;

      if (refreshToken) {
        if (!refreshPromise) {
          refreshPromise = (async () => {
            try {
              const refreshResult = await rawBaseQuery(
                {
                  url: '/auth/refresh',
                  method: 'POST',
                  body: { refreshToken },
                },
                api,
                extraOptions
              );

              if (refreshResult.data) {
                const data = refreshResult.data as { user: User; token: string; refreshToken: string };
                api.dispatch(updateTokens({ token: data.token, refreshToken: data.refreshToken }));
                return true;
              }
              return false;
            } catch {
              return false;
            } finally {
              refreshPromise = null;
            }
          })();
        }

        const refreshed = await refreshPromise;
        if (refreshed) {
          // Retry the original request with the newly stored token
          result = await rawBaseQuery(args, api, extraOptions);
        } else {
          // Refresh failed — force logout
          api.dispatch(logout());
          api.dispatch(apiSlice.util.resetApiState());
          window.dispatchEvent(new CustomEvent('system-error', { detail: i18n.t('common.session_expired', 'Your session has expired. Please log in again.') }));
        }
      } else {
        // No refresh token available — force logout
        api.dispatch(logout());
        api.dispatch(apiSlice.util.resetApiState());
        window.dispatchEvent(new CustomEvent('system-error', { detail: i18n.t('common.session_expired', 'Your session has expired. Please log in again.') }));
      }
    } 
    // Handle 503 Service Unavailable -> Maintenance Mode
    else if (result.error.status === 503) {
      const errorData = result.error.data as { message?: string } | undefined;
      const maintenanceDetail =
        errorData?.message ||
        i18n.t('common.maintenance_notice', 'The system is under scheduled maintenance. Please try again later.');
      window.dispatchEvent(
        new CustomEvent('system-maintenance', { detail: maintenanceDetail })
      );
    }
    // Handle System Errors (Network down, Server Error >= 500, etc)
    else if (
      result.error.status === 'FETCH_ERROR' || 
      result.error.status === 'TIMEOUT_ERROR' || 
      (typeof result.error.status === 'number' && result.error.status >= 500)
    ) {
      const isColdStartLike = isColdStartTransientError(result.error);
      window.dispatchEvent(new CustomEvent('system-error', { 
        detail: isColdStartLike
          ? i18n.t(
              'common.server_cold_start_error',
              'The server may still be waking up (free tier takes ~30–60s). Please wait a moment and try again.',
            )
          : i18n.t('common.server_error', 'Server returned an error or network is unavailable. Please try again later.')
      }));
    }
  }

  return result;
};

export interface ActiveSession {
  id: number;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: number;
  expiresAt: number;
  isCurrent: boolean;
}

export const apiSlice = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Words', 'Reviews', 'User', 'Sessions', 'Leaderboard', 'Decks', 'Achievements', 'Notifications'],
  endpoints: (builder) => ({
    // Auth
    login: builder.mutation<{ user: User; token: string; refreshToken: string }, { email: string; password: string }>({
      query: (credentials) => ({
        url: '/auth/login',
        method: 'POST',
        body: credentials,
      }),
    }),
    register: builder.mutation<{ message: string; email: string; _devVerificationToken?: string }, { email: string; password: string; fullName: string }>({
      query: (userData) => ({
        url: '/auth/register',
        method: 'POST',
        body: userData,
      }),
    }),
    getMe: builder.query<{ user: User }, void>({
      query: () => '/auth/me',
      providesTags: ['User'],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(updateUser(data.user));
        } catch {
          // The session is allowed to remain anonymous when the profile lookup fails.
        }
      },
    }),
    refreshToken: builder.mutation<{ user: User; token: string; refreshToken: string }, { refreshToken: string }>({
      query: (body) => ({
        url: '/auth/refresh',
        method: 'POST',
        body,
      }),
    }),
    updateProfile: builder.mutation<{ user: User; message: string }, { fullName?: string; avatar?: string; profile?: UserProfile }>({
      query: (data) => ({
        url: '/auth/profile',
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: ['User'],
    }),
    changePassword: builder.mutation<{ message: string }, { currentPassword: string; newPassword: string }>({
      query: (data) => ({
        url: '/auth/change-password',
        method: 'POST',
        body: data,
      }),
    }),
    forgotPassword: builder.mutation<{ message: string; _devResetToken?: string }, { email: string }>({
      query: (data) => ({
        url: '/auth/forgot-password',
        method: 'POST',
        body: data,
      }),
    }),
    resetPassword: builder.mutation<{ message: string }, { email: string; resetToken: string; newPassword: string }>({
      query: (data) => ({
        url: '/auth/reset-password',
        method: 'POST',
        body: data,
      }),
    }),
    verifyEmail: builder.mutation<{ user: User; token: string; refreshToken: string; message: string }, { email: string; token: string }>({
      query: (data) => ({
        url: '/auth/verify-email',
        method: 'POST',
        body: data,
      }),
    }),
    resendVerification: builder.mutation<{ message: string; _devVerificationToken?: string }, { email: string }>({
      query: (data) => ({
        url: '/auth/resend-verification',
        method: 'POST',
        body: data,
      }),
    }),
    logoutServer: builder.mutation<{ message: string }, { refreshToken?: string } | void>({
      query: (body) => ({
        url: '/auth/logout',
        method: 'POST',
        body,
      }),
    }),
    getMySessions: builder.query<ActiveSession[], { refreshToken?: string | null } | void>({
      query: (arg) => ({
        url: '/auth/sessions',
        headers: arg?.refreshToken ? { 'X-Refresh-Token': arg.refreshToken } : undefined,
      }),
      providesTags: ['Sessions'],
    }),
    revokeSession: builder.mutation<{ success: boolean; message: string }, number>({
      query: (sessionId) => ({
        url: `/auth/sessions/${sessionId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Sessions'],
    }),
    revokeOtherSessions: builder.mutation<
      { success: boolean; revokedCount: number; keptCurrentSession: boolean; message: string },
      { refreshToken?: string } | void
    >({
      query: (body) => ({
        url: '/auth/sessions/revoke-others',
        method: 'POST',
        body: body || {},
      }),
      invalidatesTags: ['Sessions'],
    }),
    requestEmailChange: builder.mutation<
      { message: string; pendingEmail: string },
      { newEmail: string; currentPassword: string }
    >({
      query: (body) => ({
        url: '/auth/request-email-change',
        method: 'POST',
        body,
      }),
    }),
    confirmEmailChange: builder.mutation<
      { message: string; user: User; token: string },
      { newEmail: string; token: string; refreshToken?: string }
    >({
      query: (body) => ({
        url: '/auth/confirm-email-change',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User', 'Sessions'],
    }),

    // Dashboard
    getDashboardStats: builder.query<DashboardStats, void>({
      query: () => '/dashboard',
      providesTags: ['Words', 'Reviews'],
    }),
    getStudyStats: builder.query<StudyStats, { year?: number; month?: number } | void>({
      query: (params) => ({
        url: '/reviews/stats',
        params: params || {},
      }),
      providesTags: ['Reviews'],
    }),

    // Words
    getWords: builder.query<PaginatedResponse<Word>, { page?: number; limit?: number | 'all'; search?: string; type?: string; status?: string } | void>({
      query: (params) => {
        const queryParams = params ? { ...params } : {};
        if (queryParams.limit === 'all') {
          queryParams.limit = 200;
        }
        return {
          url: '/words',
          params: queryParams,
        };
      },
      providesTags: ['Words'],
    }),
    createWord: builder.mutation<Word, CreateWordDTO>({
      query: (newWord) => ({
        url: '/words',
        method: 'POST',
        body: newWord,
      }),
      invalidatesTags: ['Words', 'Reviews', 'Achievements'],
    }),
    updateWord: builder.mutation<Word, { id: number; data: Partial<CreateWordDTO> }>({
      query: ({ id, data }) => ({
        url: `/words/${id}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: ['Words', 'Reviews'],
    }),
    deleteWord: builder.mutation<void, number>({
      query: (id) => ({
        url: `/words/${id}`,
        method: 'DELETE',
        responseHandler: 'text',
      }),
      invalidatesTags: ['Words', 'Reviews'],
    }),
    deleteBulkWords: builder.mutation<{ success: boolean; count: number }, { wordIds: number[] }>({
      query: (data) => ({
        url: '/words/delete-bulk',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Words', 'Reviews'],
    }),
    importWords: builder.mutation<{ imported: number }, ImportedWord[]>({
      query: (words) => ({
        url: '/words/import',
        method: 'POST',
        body: { words },
      }),
      invalidatesTags: ['Words', 'Reviews', 'Achievements'],
    }),
    aiExtractWords: builder.mutation<
      AiExtractResponse,
      {
        text: string;
        maxWords?: number;
        provider?: AiProvider;
        apiKey?: string;
        model?: AiModel;
      }
    >({
      query: ({ text, maxWords, provider, apiKey, model }) => {
        const trimmedApiKey = apiKey?.trim();
        return {
          url: '/words/ai-extract',
          method: 'POST',
          headers: trimmedApiKey ? { 'X-AI-Api-Key': trimmedApiKey } : undefined,
          body: {
            text,
            ...(maxWords !== undefined ? { maxWords } : {}),
            ...(provider ? { provider } : {}),
            ...(model ? { model } : {}),
          },
        };
      },
    }),
    testAiKey: builder.mutation<
      TestAiKeyResponse,
      { provider?: AiProvider; apiKey: string; model?: AiModel }
    >({
      query: ({ provider, apiKey, model }) => {
        const trimmedApiKey = apiKey.trim();
        return {
          url: '/words/ai-test',
          method: 'POST',
          headers: trimmedApiKey ? { 'X-AI-Api-Key': trimmedApiKey } : undefined,
          body: {
            ...(provider ? { provider } : {}),
            ...(model ? { model } : {}),
          },
        };
      },
    }),
    aiLookupWord: builder.mutation<
      AiLookupResponse,
      { word: string; contextSentence?: string; provider?: AiProvider; apiKey?: string; model?: AiModel }
    >({
      query: ({ word, contextSentence, provider, apiKey, model }) => {
        const trimmedApiKey = apiKey?.trim();
        return {
          url: '/words/ai-lookup',
          method: 'POST',
          headers: trimmedApiKey ? { 'X-AI-Api-Key': trimmedApiKey } : undefined,
          body: {
            word,
            ...(contextSentence ? { contextSentence } : {}),
            ...(provider ? { provider } : {}),
            ...(model ? { model } : {}),
          },
        };
      },
    }),
    getCuratedDecks: builder.query<{ success: boolean; data: VocabularyDeckSummary[] }, { category?: string; search?: string } | void>({
      query: (params) => ({ url: '/decks/curated', params: params || undefined }),
      providesTags: ['Decks'],
    }),
    getDeck: builder.query<{ success: boolean; data: VocabularyDeck }, number>({
      query: (id) => `/decks/${id}`,
      providesTags: ['Decks'],
    }),
    importDeck: builder.mutation<{ success: boolean; importedCount: number; skippedCount: number; message: string }, { id: number; words?: string[] }>({
      query: ({ id, words }) => ({
          url: `/decks/${id}/import`,
          method: 'POST',
          body: words ? { words } : {},
      }),
      invalidatesTags: ['Words', 'Reviews', 'Achievements'],
    }),

    // Reviews
    getDueReviews: builder.query<Review[], { mode?: 'weak'; wordId?: number } | void>({
      query: (params) => ({
        url: '/reviews/due',
        params: params || undefined,
      }),
      providesTags: ['Reviews'],
    }),
    updateSRS: builder.mutation<Review, { reviewId: number; quality: number }>({
      query: (data) => ({
        url: '/reviews/update',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Reviews', 'Words', 'Achievements'],
    }),
    resetProgress: builder.mutation<{ success: boolean; count: number }, number[]>({
      query: (wordIds) => ({
        url: '/reviews/reset',
        method: 'POST',
        body: { wordIds },
      }),
      invalidatesTags: ['Reviews', 'Words'],
    }),
    updateSettings: builder.mutation<{ settings: UserSettings; message: string }, UpdateSettingsPayload>({
      query: (settings) => ({
        url: '/settings',
        method: 'PATCH',
        body: settings,
      }),
      invalidatesTags: ['User'],
      async onQueryStarted(_arg, { dispatch, queryFulfilled, getState }) {
        try {
          const { data } = await queryFulfilled;
          const currentUser = (getState() as RootState).auth.user;
          if (currentUser) {
            dispatch(updateUser({ ...currentUser, settings: data.settings }));
          }
        } catch {
          // The mutation result already reports the error to the caller.
        }
      },
    }),
    getSettings: builder.query<SettingsData, void>({
      query: () => '/settings',
      providesTags: ['User'],
    }),
    deactivateAccount: builder.mutation<{ message: string }, void>({
      query: () => ({
        url: '/settings/deactivate',
        method: 'PATCH',
      }),
    }),
    // Achievements & Games
    getUserAchievements: builder.query<{
      achievements: Array<{
        id: string;
        title: string;
        desc: string;
        unlocked: boolean;
        unlockedAt?: string | null;
        progress: number;
        target: number;
      }>;
    }, void>({
      query: () => '/user/achievements',
      providesTags: ['User', 'Achievements'],
    }),
    unlockAchievement: builder.mutation<{ success: boolean; achievementId: string }, string>({
      query: (achievementId) => ({
        url: `/user/achievements/${achievementId}/unlock`,
        method: 'POST',
      }),
      invalidatesTags: ['User', 'Achievements'],
    }),
    recordGameSessionFull: builder.mutation<{ success: boolean; sessionId: number; newPersonalBest: boolean }, { gameType: GameType; score: number; timeSpentSeconds: number; wordIds: number[] }>({
      query: (data) => ({
        url: '/games/session',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['User', 'Reviews', 'Leaderboard', 'Achievements'],
    }),
    getGameLeaderboard: builder.query<LeaderboardEntry[], LeaderboardQuery | void>({
      query: (params) => ({
        url: '/games/leaderboard',
        params: params || undefined,
      }),
      providesTags: ['Leaderboard'],
    }),

    // Notifications & Web Push (VAPID)
    getNotifications: builder.query<
      NotificationsListResponse,
      { page?: number; limit?: number; unreadOnly?: boolean } | void
    >({
      query: (params) => ({
        url: '/notifications',
        params: params || undefined,
      }),
      providesTags: ['Notifications'],
    }),
    getUnreadNotificationCount: builder.query<{ unreadCount: number }, void>({
      query: () => '/notifications/unread-count',
      providesTags: ['Notifications'],
    }),
    markNotificationRead: builder.mutation<NotificationItem, number>({
      query: (id) => ({
        url: `/notifications/${id}/read`,
        method: 'PATCH',
      }),
      invalidatesTags: ['Notifications'],
    }),
    markAllNotificationsRead: builder.mutation<{ updated: number }, void>({
      query: () => ({
        url: '/notifications/read-all',
        method: 'PATCH',
      }),
      invalidatesTags: ['Notifications'],
    }),
    deleteNotification: builder.mutation<{ deleted: boolean }, number>({
      query: (id) => ({
        url: `/notifications/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Notifications'],
    }),
    clearReadNotifications: builder.mutation<{ deleted: number }, void>({
      query: () => ({
        url: '/notifications/read',
        method: 'DELETE',
      }),
      invalidatesTags: ['Notifications'],
    }),
    getPushConfig: builder.query<PushConfigResponse, void>({
      query: () => '/notifications/push/config',
    }),
    getPushSubscriptions: builder.query<PushSubscriptionItem[], void>({
      query: () => '/notifications/push/subscriptions',
      providesTags: ['Notifications'],
    }),
    subscribePush: builder.mutation<
      PushSubscriptionItem,
      {
        endpoint: string;
        keys: { p256dh: string; auth: string };
        deviceLabel?: string;
        userAgent?: string;
      }
    >({
      query: (body) => ({
        url: '/notifications/push/subscribe',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Notifications', 'User'],
    }),
    unsubscribePush: builder.mutation<{ removed: number }, { endpoint: string }>({
      query: (body) => ({
        url: '/notifications/push/unsubscribe',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Notifications', 'User'],
    }),
    deletePushSubscription: builder.mutation<{ deleted: boolean }, number>({
      query: (id) => ({
        url: `/notifications/push/subscriptions/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Notifications'],
    }),
    sendTestNotification: builder.mutation<SendTestNotificationResponse, void>({
      query: () => ({
        url: '/notifications/push/test',
        method: 'POST',
      }),
      invalidatesTags: ['Notifications'],
    }),




  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useGetMeQuery,
  useRefreshTokenMutation,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useVerifyEmailMutation,
  useResendVerificationMutation,
  useLogoutServerMutation,
  useGetMySessionsQuery,
  useRevokeSessionMutation,
  useRevokeOtherSessionsMutation,
  useRequestEmailChangeMutation,
  useConfirmEmailChangeMutation,
  useUpdateSettingsMutation,
  useGetSettingsQuery,
  useGetDashboardStatsQuery,
  useGetStudyStatsQuery,
  useGetWordsQuery,
  useCreateWordMutation,
  useUpdateWordMutation,
  useDeleteWordMutation,
  useDeleteBulkWordsMutation,
  useImportWordsMutation,
  useGetDueReviewsQuery,
  useUpdateSRSMutation,
  useResetProgressMutation,
  useLazyGetWordsQuery,
  useDeactivateAccountMutation,
  useGetUserAchievementsQuery,
  useUnlockAchievementMutation,
  useRecordGameSessionFullMutation,
  useGetGameLeaderboardQuery,
  useAiExtractWordsMutation,
  useTestAiKeyMutation,
  useAiLookupWordMutation,
  useGetCuratedDecksQuery,
  useGetDeckQuery,
  useImportDeckMutation,
  useGetNotificationsQuery,
  useGetUnreadNotificationCountQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useDeleteNotificationMutation,
  useClearReadNotificationsMutation,
  useGetPushConfigQuery,
  useGetPushSubscriptionsQuery,
  useSubscribePushMutation,
  useUnsubscribePushMutation,
  useDeletePushSubscriptionMutation,
  useSendTestNotificationMutation,
} = apiSlice;
