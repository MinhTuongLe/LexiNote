import { useGetSummaryQuery, useGetChartDataQuery } from '@/store/api/analyticsApi';
import type { ChartDataPoint } from '@/store/api/analyticsApi';
import { Users, BookOpen, Activity, TrendingUp } from 'lucide-react';
import { useState, useMemo } from 'react';

export function useOverview() {
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | '1y'>('7d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const dateRangeError = useMemo(() => {
    if (!startDate && !endDate) return null;
    if (!startDate || !endDate) return null;
    const startMs = new Date(`${startDate}T00:00:00.000Z`).getTime();
    const endMs = new Date(`${endDate}T00:00:00.000Z`).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
      return 'Invalid date format.';
    }
    if (startMs > endMs) {
      return 'Start date must be on or before end date.';
    }
    const diffDays = (endMs - startMs) / (1000 * 60 * 60 * 24);
    if (diffDays > 366) {
      return 'Custom date range cannot exceed 366 days.';
    }
    return null;
  }, [startDate, endDate]);

  const chartParams = useMemo(() => {
    if (startDate && endDate) {
      return { startDate, endDate };
    }
    return { range: timeRange };
  }, [timeRange, startDate, endDate]);

  const {
    data: stats,
    isLoading: isSummaryLoading,
    error: summaryError,
    refetch: refetchSummary,
  } = useGetSummaryQuery();
  const {
    data: chartData,
    isLoading: isChartLoading,
    error: chartError,
    refetch: refetchChart,
  } = useGetChartDataQuery(chartParams, {
    skip: Boolean(dateRangeError),
  });

  const formatNumber = (num?: number | string | null) => {
    if (num == null) return '0';
    return new Intl.NumberFormat().format(Number(num));
  };

  const kpis = useMemo(
    () => [
      {
        label: 'Total Users',
        value: stats ? formatNumber(stats.totalUsers) : '—',
        change: stats?.userChange ? String(stats.userChange) : null,
        href: '/dashboard/users',
        icon: Users,
        theme: '#f43f5e',
        bg: 'rgba(244, 63, 94, 0.12)',
        textColor: 'text-rose-600 dark:text-rose-400',
        bgColor: 'bg-rose-500/10',
      },
      {
        label: 'Word Count',
        value: stats ? formatNumber(stats.totalWords) : '—',
        change: stats?.wordChange ? String(stats.wordChange) : null,
        href: '/dashboard/words',
        icon: BookOpen,
        theme: '#10b981',
        bg: 'rgba(16, 185, 129, 0.12)',
        textColor: 'text-emerald-600 dark:text-emerald-400',
        bgColor: 'bg-emerald-500/10',
      },
      {
        label: 'Active Sessions',
        value: stats ? formatNumber(stats.activeSessions) : '—',
        change: null,
        href: '/dashboard/users',
        icon: Activity,
        theme: '#a855f7',
        bg: 'rgba(168, 85, 247, 0.12)',
        textColor: 'text-purple-600 dark:text-purple-400',
        bgColor: 'bg-purple-500/10',
      },
      {
        label: 'Tracked Reviews',
        value: stats ? formatNumber(stats.totalReviews) : '—',
        change: null,
        href: '/dashboard/moderation',
        icon: TrendingUp,
        theme: '#f59e0b',
        bg: 'rgba(245, 158, 11, 0.12)',
        textColor: 'text-amber-600 dark:text-amber-400',
        bgColor: 'bg-amber-500/10',
      },
    ],
    [stats]
  );

  const formattedChartData = useMemo(() => {
    if (!chartData || !Array.isArray(chartData)) return [];
    return chartData.map((point: ChartDataPoint) => {
      const parts = point.date ? point.date.split('-') : [];
      const fallbackName = parts.length === 3 ? `${parts[2]}/${parts[1]}` : point.date || '';
      return {
        ...point,
        name: (point.name as string) || fallbackName,
        words: Number(point.words ?? point.newWords ?? 0),
        reviews: Number(point.reviewsCount ?? 0),
        activeUsers: Number(point.activeUsers ?? 0),
        newUsers: Number(point.newUsers ?? 0),
      };
    });
  }, [chartData]);

  return {
    kpis,
    srsStats: stats?.srsStats,
    rawStats: stats,
    chartData: formattedChartData,
    timeRange,
    setTimeRange,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    dateRangeError,
    refetchSummary,
    refetchChart,
    isLoading: isSummaryLoading || isChartLoading,
    error: summaryError || chartError,
  };
}
