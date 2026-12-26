import { dashboardApi } from './dashboardApi';

export interface HardestWord {
  id: number;
  word: string;
  meaningVi: string;
  type: string;
  correctCount: number;
  wrongCount: number;
  easeFactor: number;
}

export interface SrsStats {
  totalCorrect: number;
  totalWrong: number;
  retentionRate: number;
  avgEaseFactor: number;
  hardestWords: HardestWord[];
}

export interface AnalyticsSummary {
  totalUsers?: number;
  totalWords?: number;
  activeUsers?: number;
  activeSessions?: number;
  totalReviews?: number;
  userChange?: string;
  wordChange?: string;
  retentionRate?: number;
  srsStats?: SrsStats;
  [key: string]: unknown;
}

export interface ChartDataPoint {
  date: string;
  activeUsers?: number;
  newUsers?: number;
  newWords?: number;
  reviewsCount?: number;
  [key: string]: unknown;
}

export interface ServerHealth {
  success: boolean;
  data: {
    memory: {
      heapUsedMB: number;
      heapTotalMB: number;
      rssMB: number;
      usagePercentage: number;
    };
    uptimeSeconds: number;
    uptimeFormatted: string;
    nodeVersion: string;
    platform: string;
    timestamp: number;
  };
}

export interface ActivityItem {
  id: number | string;
  type?: 'USER' | 'WORD' | 'AUDIT';
  message: string;
  sub?: string;
  time: string;
  createdAt?: string;
}

export interface WordCluster {
  name: string;
  count: number;
}

export const analyticsApi = dashboardApi.injectEndpoints({
  endpoints: (builder) => ({
    getSummary: builder.query<AnalyticsSummary, void>({
      query: () => '/analytics/summary',
      providesTags: ['Stats'],
    }),
    getChartData: builder.query<
      ChartDataPoint[],
      { range?: string; startDate?: string; endDate?: string } | void
    >({
      query: (params) => ({
        url: '/analytics/traffic',
        params: params || undefined,
      }),
      providesTags: ['Stats'],
    }),
    getRecentActivity: builder.query<ActivityItem[], void>({
      query: () => '/analytics/activity',
      providesTags: ['Stats'],
    }),
    getServerHealth: builder.query<ServerHealth, void>({
      query: () => '/analytics/server-health',
      providesTags: ['Health'],
    }),
    getWordClusters: builder.query<WordCluster[], void>({
      query: () => '/analytics/clusters',
      providesTags: ['Stats'],
    }),
    exportAnalytics: builder.query<
      string,
      { range?: string; startDate?: string; endDate?: string } | void
    >({
      query: (params) => ({ url: '/analytics/export', params: params || undefined, responseHandler: 'text' }),
    }),
  }),
});

export const { 
  useGetSummaryQuery, 
  useGetChartDataQuery, 
  useGetRecentActivityQuery,
  useGetServerHealthQuery,
  useGetWordClustersQuery,
  useLazyExportAnalyticsQuery,
} = analyticsApi;
