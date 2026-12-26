import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Layers,
  Zap,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Clock,
  BrainCircuit,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Cpu,
  Download,
  BarChart3,
} from 'lucide-react';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MetricCardSkeleton, ChartSkeleton, ActivityStreamSkeleton } from '@/components/ui/skeletons';
import { useOverview } from './useOverview';
import {
  useGetRecentActivityQuery,
  useGetServerHealthQuery,
  useGetWordClustersQuery,
  useLazyExportAnalyticsQuery,
} from '@/store/api/analyticsApi';
import { useResetWordSrsMutation } from '@/store/api/wordsApi';
import { useToast } from '@/components/ui/Toast';
import PageHeader from '@/components/common/PageHeader';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { downloadTextFile } from '@/utils/export';
import { getErrorMessage } from '@/utils/errors';
import ReModal from '@/components/ui/ReModal';

const readLiveSyncSetting = (): boolean => {
  try {
    const raw = localStorage.getItem('lexi_settings');
    if (!raw) return true;
    const parsed = JSON.parse(raw);
    return parsed?.toggles?.sync !== false;
  } catch {
    return true;
  }
};

const OverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [liveSync, setLiveSync] = useState(readLiveSyncSetting);
  const {
    kpis,
    srsStats,
    chartData,
    timeRange,
    setTimeRange,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    dateRangeError,
    refetchSummary,
    refetchChart,
    isLoading,
    error: overviewError,
  } = useOverview();
  const { data: recentActivities, isLoading: isActivityLoading } = useGetRecentActivityQuery();
  const { data: serverHealth, refetch: refetchHealth } = useGetServerHealthQuery(undefined, {
    pollingInterval: liveSync ? 15000 : 0,
  });
  const { data: clusters = [], isLoading: isClustersLoading } = useGetWordClustersQuery();
  const [exportAnalytics, { isFetching: isExporting }] = useLazyExportAnalyticsQuery();
  const [resetWordSrs] = useResetWordSrsMutation();

  const [resettingWordId, setResettingWordId] = useState<number | null>(null);
  const [pendingResetWord, setPendingResetWord] = useState<{ id: number; word: string } | null>(null);
  const [isRefetchingHealth, setIsRefetchingHealth] = useState(false);
  const [chartMetric, setChartMetric] = useState<'all' | 'words' | 'users' | 'reviews' | 'activeUsers'>('all');
  const [isScanning, setIsScanning] = useState(false);
  const [isClustersOpen, setIsClustersOpen] = useState(false);

  useEffect(() => {
    const syncHandler = () => setLiveSync(readLiveSyncSetting());
    window.addEventListener('lexi-settings-changed', syncHandler);
    return () => window.removeEventListener('lexi-settings-changed', syncHandler);
  }, []);

  const handleConfirmResetWord = async () => {
    if (!pendingResetWord) return;
    try {
      setResettingWordId(pendingResetWord.id);
      await resetWordSrs(pendingResetWord.id).unwrap();
      toast.success('SRS Progress Reset', `SRS learning progress for "${pendingResetWord.word}" has been reset.`);
      setPendingResetWord(null);
    } catch (err: unknown) {
      toast.error('Reset Failed', getErrorMessage(err, `Could not reset learning progress for "${pendingResetWord.word}".`));
      return false;
    } finally {
      setResettingWordId(null);
    }
  };

  const handleRefreshHealth = async () => {
    setIsRefetchingHealth(true);
    try {
      await refetchHealth().unwrap();
      toast.success('Health Refreshed', 'Server resource metrics updated.');
    } catch (err: unknown) {
      toast.error('Refresh Failed', getErrorMessage(err, 'Could not fetch server health metrics.'));
    } finally {
      setIsRefetchingHealth(false);
    }
  };

  const handleScan = async () => {
    setIsScanning(true);
    try {
      const [healthPayload, summary] = await Promise.all([
        refetchHealth().unwrap(),
        refetchSummary().unwrap(),
      ]);
      const health = healthPayload?.data;
      toast.success(
        'System Scan Complete',
        `API healthy. ${summary?.totalUsers ?? 0} users, ${summary?.totalWords ?? 0} words, ${health?.memory.usagePercentage ?? 0}% heap usage.`
      );
    } catch (err: unknown) {
      toast.error('System Scan Failed', getErrorMessage(err, 'Could not verify all system metrics.'));
    } finally {
      setIsScanning(false);
    }
  };

  const handleExportAnalytics = async () => {
    if (dateRangeError) {
      toast.error('Invalid Date Range', dateRangeError);
      return;
    }
    try {
      const params = startDate && endDate ? { startDate, endDate } : { range: timeRange };
      const csv = await exportAnalytics(params).unwrap();
      downloadTextFile(csv, 'lexinote_analytics_overview');
      toast.success('Export Successful', 'Downloaded analytics report CSV.');
    } catch (err: unknown) {
      toast.error('Export Failed', getErrorMessage(err, 'Could not download analytics report.'));
    }
  };

  const hasChartActivity = chartData.some(
    (point) => point.words > 0 || point.newUsers > 0 || point.reviews > 0 || point.activeUsers > 0
  );

  return (
    <div className="space-y-6" id="overview-container">
      <PageHeader
        title="System Overview"
        description="Real-time learning metrics and vocabulary acquisition."
        action={
          <>
            <Button
              variant="outline"
              size="sm"
              className="h-9 px-3.5 border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted"
              onClick={handleExportAnalytics}
              disabled={isExporting || Boolean(dateRangeError)}
            >
              <Download size={14} className="mr-1.5" /> {isExporting ? 'Exporting...' : 'Export Summary'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 px-3.5 border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted"
              onClick={() => setIsClustersOpen(true)}
            >
              <Layers size={14} className="mr-1.5" /> View Clusters
            </Button>
            <Button
              size="sm"
              className="h-9 px-4 min-w-[130px] font-semibold transition-all shadow-xs"
              onClick={handleScan}
              disabled={isScanning}
            >
              {isScanning ? (
                <><RefreshCw size={14} className="mr-1.5 animate-spin" /> Analyzing...</>
              ) : (
                <><Zap size={14} className="mr-1.5 fill-current" /> System Scan</>
              )}
            </Button>
          </>
        }
      />

      {/* KPI Cards Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="kpi-grid">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <MetricCardSkeleton key={i} />)
        ) : (
          kpis.map((item, i) => {
            const hasChange = typeof item.change === 'string' && item.change.length > 0;
            const isPositive = hasChange && item.change!.startsWith('+');
            return (
              <Card
                key={i}
                onClick={() => item.href && navigate(item.href)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && item.href) {
                    e.preventDefault();
                    navigate(item.href);
                  }
                }}
                className="border-border/60 bg-card shadow-xs hover:border-primary/40 hover:shadow-sm transition-all cursor-pointer group"
              >
                <CardContent className="p-5">
                  <div className="flex justify-between items-start mb-4">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105"
                      style={{ backgroundColor: item.bg, color: item.theme }}
                    >
                      <item.icon size={20} />
                    </div>
                    {hasChange ? (
                      <div
                        className={`inline-flex items-center gap-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                          isPositive
                            ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                            : 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20'
                        }`}
                      >
                        {isPositive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                        {item.change}
                      </div>
                    ) : (
                      <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-md text-muted-foreground bg-muted/50 border border-border/60">
                        Live
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{item.label}</p>
                    <div className="mt-1">
                      <h3 className="text-2xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
                        {item.value}
                      </h3>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Main Grid: Chart & Activity Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {isLoading ? (
          <div className="lg:col-span-8">
            <ChartSkeleton />
          </div>
        ) : (
          <Card className="lg:col-span-8 border-border/60 bg-card shadow-xs min-w-0">
            <CardContent className="p-6">
              <div className="flex flex-col gap-4 mb-6">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">Acquisition & Learning Trends</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">New words, registrations, active learners, and review volume</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                    <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg border border-border/40">
                      {(
                        [
                          { key: 'all', label: 'All' },
                          { key: 'words', label: 'Words' },
                          { key: 'users', label: 'New Users' },
                          { key: 'activeUsers', label: 'Active' },
                          { key: 'reviews', label: 'Reviews' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setChartMetric(m.key)}
                          className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                            chartMetric === m.key
                              ? 'bg-card text-foreground shadow-xs border border-border/50'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg border border-border/40">
                      {(['7d', '30d', '90d', '1y'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            setStartDate('');
                            setEndDate('');
                            setTimeRange(r);
                          }}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all uppercase cursor-pointer ${
                            !startDate && !endDate && timeRange === r
                              ? 'bg-card text-foreground shadow-xs border border-border/50'
                              : 'text-muted-foreground hover:text-foreground hover:bg-card/50'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Custom Date Range Filter */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted-foreground font-medium">Custom range:</span>
                  <Input
                    type="date"
                    aria-label="Analytics start date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-8 w-36 text-xs bg-muted/30"
                  />
                  <span className="text-muted-foreground">to</span>
                  <Input
                    type="date"
                    aria-label="Analytics end date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="h-8 w-36 text-xs bg-muted/30"
                  />
                  {(startDate || endDate) && (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        setStartDate('');
                        setEndDate('');
                      }}
                    >
                      Reset
                    </Button>
                  )}
                </div>
              </div>

              {dateRangeError ? (
                <div
                  role="alert"
                  className="h-[320px] flex flex-col items-center justify-center border border-amber-500/30 rounded-xl bg-amber-500/5 text-center px-4 gap-2"
                >
                  <AlertTriangle size={28} className="text-amber-500" />
                  <p className="text-sm font-semibold text-foreground">Invalid date range</p>
                  <p className="text-xs text-muted-foreground max-w-sm">{dateRangeError}</p>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setStartDate('');
                      setEndDate('');
                    }}
                  >
                    Reset Date Range
                  </Button>
                </div>
              ) : overviewError ? (
                <div
                  role="alert"
                  className="h-[320px] flex flex-col items-center justify-center border border-destructive/30 rounded-xl bg-destructive/5 text-center px-4 gap-2"
                >
                  <AlertTriangle size={28} className="text-destructive" />
                  <p className="text-sm font-semibold text-foreground">Failed to load analytics</p>
                  <p className="text-xs text-muted-foreground max-w-sm">
                    {getErrorMessage(overviewError, 'Could not fetch analytics metrics from the server.')}
                  </p>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      void refetchSummary();
                      refetchChart?.();
                    }}
                  >
                    <RefreshCw size={12} className="mr-1" /> Retry
                  </Button>
                </div>
              ) : chartData.length === 0 || !hasChartActivity ? (
                <div className="h-[320px] flex flex-col items-center justify-center border border-dashed border-border/70 rounded-xl bg-muted/10 text-center px-4">
                  <BarChart3 size={28} className="text-muted-foreground mb-2 opacity-60" />
                  <p className="text-sm font-semibold text-foreground">No chart activity in this period</p>
                  <p className="text-xs text-muted-foreground mt-1">Try expanding the time range or selecting a different date window.</p>
                </div>
              ) : (
                <div className="h-[320px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={320}>
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorWords" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0} />
                        </linearGradient>
                        <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                        </linearGradient>
                        <linearGradient id="colorActive" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
                        </linearGradient>
                        <linearGradient id="colorReviews" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-border/40" />
                      <XAxis dataKey="name" stroke="currentColor" className="text-muted-foreground" fontSize={11} tickLine={false} axisLine={false} dy={10} />
                      <YAxis stroke="currentColor" className="text-muted-foreground" fontSize={11} tickLine={false} axisLine={false} dx={-10} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--border)',
                          borderRadius: '0.75rem',
                          color: 'var(--foreground)',
                          boxShadow: '0 4px 20px -2px rgba(0,0,0,0.08)',
                          fontSize: '12px',
                          fontWeight: 500,
                        }}
                        cursor={{ stroke: '#f43f5e', strokeWidth: 1.5, strokeDasharray: '4 4' }}
                      />
                      {(chartMetric === 'all' || chartMetric === 'words') && (
                        <Area type="monotone" name="New Words" dataKey="words" stroke="#f43f5e" strokeWidth={2.5} fillOpacity={1} fill="url(#colorWords)" />
                      )}
                      {(chartMetric === 'all' || chartMetric === 'users') && (
                        <Area type="monotone" name="New Users" dataKey="newUsers" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorUsers)" />
                      )}
                      {(chartMetric === 'all' || chartMetric === 'activeUsers') && (
                        <Area type="monotone" name="Active Users" dataKey="activeUsers" stroke="#8b5cf6" strokeWidth={2} fillOpacity={1} fill="url(#colorActive)" />
                      )}
                      {(chartMetric === 'all' || chartMetric === 'reviews') && (
                        <Area type="monotone" name="Reviews" dataKey="reviews" stroke="#f59e0b" strokeWidth={2} fillOpacity={1} fill="url(#colorReviews)" />
                      )}
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 mt-3 pt-3 border-t border-border/40 text-xs">
                <div className={`flex items-center gap-1.5 transition-opacity ${chartMetric !== 'all' && chartMetric !== 'words' ? 'opacity-30' : ''}`}>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#f43f5e]"></span>
                  <span className="text-muted-foreground font-medium">New Words</span>
                </div>
                <div className={`flex items-center gap-1.5 transition-opacity ${chartMetric !== 'all' && chartMetric !== 'users' ? 'opacity-30' : ''}`}>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]"></span>
                  <span className="text-muted-foreground font-medium">New Users</span>
                </div>
                <div className={`flex items-center gap-1.5 transition-opacity ${chartMetric !== 'all' && chartMetric !== 'activeUsers' ? 'opacity-30' : ''}`}>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#8b5cf6]"></span>
                  <span className="text-muted-foreground font-medium">Active Users</span>
                </div>
                <div className={`flex items-center gap-1.5 transition-opacity ${chartMetric !== 'all' && chartMetric !== 'reviews' ? 'opacity-30' : ''}`}>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]"></span>
                  <span className="text-muted-foreground font-medium">Reviews</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Right Sidebar: Activity Stream & Health */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <Card className="flex-1 border-border/60 bg-card shadow-xs">
            <CardContent className="p-6">
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-5 flex items-center gap-2">
                <div className="w-1.5 h-4 bg-primary rounded-full"></div> Activity Stream
              </h3>
              <div className="space-y-4">
                {isActivityLoading ? (
                  <ActivityStreamSkeleton count={5} />
                ) : (
                  (recentActivities || []).map((log) => (
                    <div key={log.id} className="flex gap-3.5 group items-start">
                      <div
                        className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 group-hover:scale-125 transition-transform ${
                          log.type === 'AUDIT'
                            ? 'bg-amber-500'
                            : log.type === 'WORD'
                            ? 'bg-emerald-500'
                            : 'bg-primary'
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start gap-2">
                          <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                            {log.message}
                          </p>
                          <span className="text-[10px] text-muted-foreground whitespace-nowrap flex items-center gap-0.5">
                            <Clock size={10} /> {log.time}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{log.sub}</p>
                      </div>
                    </div>
                  ))
                )}
                {!isActivityLoading && (!recentActivities || recentActivities.length === 0) && (
                  <p className="text-xs text-muted-foreground text-center py-6">No recent system activity.</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card shadow-xs overflow-hidden">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                    <Cpu size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Server Health & Resources</h4>
                    <p className="text-[10px] text-muted-foreground">Real-time resource telemetry</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 text-[10px] font-semibold border border-emerald-500/20">
                    <span className={`w-1.5 h-1.5 rounded-full bg-emerald-500 ${liveSync ? 'animate-pulse' : ''}`}></span>
                    {liveSync ? 'Live 15s' : 'Manual'}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                    onClick={handleRefreshHealth}
                    title="Refresh server telemetry"
                    aria-label="Refresh server telemetry"
                  >
                    <RefreshCw size={12} className={isRefetchingHealth ? 'animate-spin' : ''} />
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="text-muted-foreground">RAM Heap Usage</span>
                    <span className="font-bold font-mono text-foreground">
                      {serverHealth?.data.memory.heapUsedMB || 0} MB / {serverHealth?.data.memory.heapTotalMB || 0} MB ({serverHealth?.data.memory.usagePercentage || 0}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        (serverHealth?.data.memory.usagePercentage || 0) > 85
                          ? 'bg-rose-500'
                          : (serverHealth?.data.memory.usagePercentage || 0) > 70
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(serverHealth?.data.memory.usagePercentage || 0, 100)}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                  <div className="p-2 rounded-lg bg-muted/30 border border-border/40">
                    <span className="text-muted-foreground block text-[10px]">RSS Memory</span>
                    <span className="font-bold font-mono text-foreground">{serverHealth?.data.memory.rssMB || 0} MB</span>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/30 border border-border/40">
                    <span className="text-muted-foreground block text-[10px]">Node Uptime</span>
                    <span className="font-bold font-mono text-foreground truncate block">{serverHealth?.data.uptimeFormatted || '—'}</span>
                  </div>
                </div>

                <div className="text-[10px] text-muted-foreground pt-1 flex justify-between items-center">
                  <span>Runtime: Node.js {serverHealth?.data.nodeVersion || 'N/A'}</span>
                  <span className="capitalize">{serverHealth?.data.platform || 'Server'}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* SRS Learning Performance & Hardest Words Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 border-border/60 bg-card shadow-xs">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500">
                  <BrainCircuit size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">SRS Spaced Repetition Analytics</h3>
                  <p className="text-[11px] text-muted-foreground">Global recall compliance and retention rate</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="bg-muted/30 p-3.5 rounded-xl border border-border/60">
                <p className="text-[10px] font-semibold text-muted-foreground uppercase">Retention Rate</p>
                <h4 className="text-2xl font-bold text-emerald-500 mt-1">
                  {srsStats ? `${srsStats.retentionRate}%` : '—'}
                </h4>
                <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1">
                  <CheckCircle2 size={10} className="text-emerald-500" /> Correct answers ratio
                </p>
              </div>

              <div className="bg-muted/30 p-3.5 rounded-xl border border-border/60">
                <p className="text-[10px] font-semibold text-muted-foreground uppercase">Avg Ease Factor</p>
                <h4 className="text-2xl font-bold text-purple-500 mt-1">
                  {srsStats ? srsStats.avgEaseFactor : '—'}
                </h4>
                <p className="text-[10px] text-muted-foreground mt-0.5">Algorithm multiplier</p>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-purple-500/5 border border-purple-500/15 text-xs text-muted-foreground">
              <span>Total Answers Recorded:</span>
              <span className="font-bold font-mono text-purple-600 dark:text-purple-400">
                {srsStats ? `${srsStats.totalCorrect + srsStats.totalWrong} answers` : '0 answers'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 border-border/60 bg-card shadow-xs">
          <CardContent className="p-6">
            <div className="flex items-center justify-between border-b border-border/60 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-rose-500/10 text-rose-500">
                  <AlertTriangle size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Highest Failure Rate Words</h3>
                  <p className="text-[11px] text-muted-foreground">Vocabulary items requiring content revision</p>
                </div>
              </div>
            </div>

            {!srsStats?.hardestWords || srsStats.hardestWords.length === 0 ? (
              <p className="text-xs text-muted-foreground italic py-8 text-center">No high-failure words identified yet.</p>
            ) : (
              <div className="space-y-2.5">
                {srsStats.hardestWords.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/20 border border-border/40 hover:bg-muted/40 transition-colors"
                  >
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-foreground">{item.word}</span>
                        <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                          {item.type}
                        </span>
                      </div>
                      <span className="text-[11px] text-muted-foreground truncate">{item.meaningVi}</span>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 font-mono text-xs w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
                      <div className="text-right">
                        <div className="text-rose-500 font-bold">✗ {item.wrongCount} errors</div>
                        <div className="text-[10px] text-muted-foreground">✓ {item.correctCount} correct</div>
                      </div>
                      <div className="text-right pl-3 border-l border-border/60">
                        <div className="text-purple-500 font-bold">EF {item.easeFactor}</div>
                        <div className="text-[10px] text-muted-foreground">Ease Factor</div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-[10px] font-semibold text-muted-foreground hover:text-foreground hover:border-primary/50"
                        disabled={resettingWordId === item.id}
                        onClick={() => setPendingResetWord({ id: item.id, word: item.word })}
                        title="Reset SRS progress to default"
                      >
                        <RotateCcw size={11} className={`mr-1 ${resettingWordId === item.id ? 'animate-spin' : ''}`} />
                        Reset SRS
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmModal
        isOpen={pendingResetWord !== null}
        onClose={() => setPendingResetWord(null)}
        onConfirm={handleConfirmResetWord}
        title="Reset SRS Progress"
        description={`Are you sure you want to reset SRS learning progress for "${pendingResetWord?.word || ''}"? All review counters and intervals will be reset to New.`}
        confirmText="Reset SRS"
        variant="warning"
        isLoading={resettingWordId !== null}
      />

      <ReModal
        isOpen={isClustersOpen}
        onClose={() => setIsClustersOpen(false)}
        title="Vocabulary Clusters"
        description="Current vocabulary distribution grouped by lexical type."
      >
        {isClustersLoading ? (
          <p className="text-sm text-muted-foreground">Loading cluster data...</p>
        ) : clusters.length === 0 ? (
          <p className="text-sm text-muted-foreground">No vocabulary clusters found.</p>
        ) : (
          <div className="space-y-3">
            {clusters.map((cluster) => {
              const maxCount = clusters[0]?.count || 1;
              const width = Math.max(8, (cluster.count / maxCount) * 100);
              return (
                <div key={cluster.name}>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="capitalize">{cluster.name}</span>
                    <span className="font-mono text-muted-foreground">{cluster.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ReModal>
    </div>
  );
};

export default OverviewPage;
