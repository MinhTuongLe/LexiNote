import React, { useEffect, useMemo, useState } from 'react';
import {
  Shield,
  Globe,
  Save,
  RefreshCw,
  Cpu,
  Database,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useGetConfigQuery,
  useUpdateConfigMutation,
  usePurgeExpiredTokensMutation,
  useCleanOrphanedRecordsMutation,
} from '@/store/api/configApi';
import { useGetServerHealthQuery } from '@/store/api/analyticsApi';
import { useToast } from '@/components/ui/Toast';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { ConfigPageSkeleton } from '@/components/ui/skeletons';
import { getErrorMessage } from '@/utils/errors';

const isLiveSyncEnabled = (): boolean => {
  try {
    const raw = localStorage.getItem('lexi_settings');
    if (!raw) return true;
    const parsed = JSON.parse(raw);
    return parsed?.toggles?.sync !== false;
  } catch {
    return true;
  }
};

const SystemConfigPage: React.FC = () => {
  const { toast } = useToast();
  const { data: config, isLoading, isError, error, refetch } = useGetConfigQuery();
  const [updateConfig, updateState] = useUpdateConfigMutation();
  const [purgeExpiredTokens, purgeState] = usePurgeExpiredTokensMutation();
  const [cleanOrphanedRecords, cleanState] = useCleanOrphanedRecordsMutation();
  const isUpdating = updateState?.isLoading ?? false;
  const isPurging = purgeState?.isLoading ?? false;
  const isCleaning = cleanState?.isLoading ?? false;

  const [liveSync, setLiveSync] = useState(isLiveSyncEnabled);

  useEffect(() => {
    const syncHandler = () => setLiveSync(isLiveSyncEnabled());
    window.addEventListener('lexi-settings-changed', syncHandler);
    return () => window.removeEventListener('lexi-settings-changed', syncHandler);
  }, []);

  const { data: health } = useGetServerHealthQuery(undefined, {
    pollingInterval: liveSync ? 30000 : 0,
  });

  const [rateLimitInput, setRateLimitInput] = useState('100');
  const [corsEnabled, setCorsEnabled] = useState(true);
  const [autoBackup, setAutoBackup] = useState(true);
  const [debugMode, setDebugMode] = useState(false);
  const [isMaintenanceMode, setIsMaintenanceMode] = useState(false);
  const [isRegistrationOpen, setIsRegistrationOpen] = useState(true);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isMaintenanceConfirmOpen, setIsMaintenanceConfirmOpen] = useState(false);
  const [pendingCleaner, setPendingCleaner] = useState<'tokens' | 'orphans' | null>(null);

  const serverValues = useMemo(
    () => ({
      rateLimit: config?.config?.rateLimit ?? config?.security?.rateLimit ?? 100,
      corsEnabled: config?.config?.corsEnabled ?? config?.security?.corsEnabled ?? true,
      isMaintenanceMode: config?.config?.isMaintenanceMode ?? config?.isMaintenanceMode ?? false,
      isRegistrationOpen: config?.config?.isRegistrationOpen ?? config?.isRegistrationOpen ?? true,
      autoBackup: config?.config?.autoBackup ?? config?.security?.autoBackup ?? true,
      debugMode: config?.config?.debugMode ?? config?.security?.debugMode ?? false,
    }),
    [config]
  );

  useEffect(() => {
    if (config) {
      queueMicrotask(() => {
        setRateLimitInput(String(serverValues.rateLimit));
        setCorsEnabled(serverValues.corsEnabled);
        setIsMaintenanceMode(serverValues.isMaintenanceMode);
        setIsRegistrationOpen(serverValues.isRegistrationOpen);
        setAutoBackup(serverValues.autoBackup);
        setDebugMode(serverValues.debugMode);
      });
    }
  }, [config, serverValues]);

  const parsedRateLimit = useMemo(() => {
    const num = Number.parseInt(rateLimitInput, 10);
    if (Number.isNaN(num)) return null;
    return Math.min(10000, Math.max(1, num));
  }, [rateLimitInput]);

  const hasUnsavedChanges = useMemo(
    () =>
      Boolean(config) &&
      ((parsedRateLimit ?? -1) !== serverValues.rateLimit ||
        corsEnabled !== serverValues.corsEnabled ||
        isMaintenanceMode !== serverValues.isMaintenanceMode ||
        isRegistrationOpen !== serverValues.isRegistrationOpen ||
        autoBackup !== serverValues.autoBackup ||
        debugMode !== serverValues.debugMode),
    [
      config,
      parsedRateLimit,
      corsEnabled,
      isMaintenanceMode,
      isRegistrationOpen,
      autoBackup,
      debugMode,
      serverValues,
    ]
  );

  const confirmReset = () => {
    setRateLimitInput('100');
    setCorsEnabled(true);
    setAutoBackup(true);
    setDebugMode(false);
    setIsMaintenanceMode(false);
    setIsRegistrationOpen(true);
    toast.info(
      'Parameters Reverted (Unsaved)',
      'Factory defaults restored locally. Click "Apply Changes" to save them to the server.'
    );
  };

  const handleApply = async () => {
    if (parsedRateLimit === null) {
      toast.error('Invalid Rate Limit', 'Enter a valid number between 1 and 10,000 requests per minute.');
      return;
    }
    setRateLimitInput(String(parsedRateLimit));
    try {
      await updateConfig({
        rateLimit: parsedRateLimit,
        corsEnabled,
        isMaintenanceMode,
        isRegistrationOpen,
        autoBackup,
        debugMode,
      }).unwrap();
      toast.success('Config Saved', 'System configuration updated safely.');
    } catch (err: unknown) {
      toast.error('Update Failed', getErrorMessage(err, 'Failed to update system config.'));
    }
  };

  const handleConfirmCleaner = async () => {
    if (pendingCleaner === 'tokens') {
      try {
        const result = await purgeExpiredTokens().unwrap();
        toast.success('Cleaner Complete', result.message || 'Expired refresh tokens purged.');
        setPendingCleaner(null);
      } catch (err: unknown) {
        toast.error('Cleaner Failed', getErrorMessage(err, 'Could not purge expired refresh tokens.'));
        return false;
      }
    } else if (pendingCleaner === 'orphans') {
      try {
        const result = await cleanOrphanedRecords().unwrap();
        toast.success('Cleaner Complete', result.message || 'Orphaned records cleaned.');
        setPendingCleaner(null);
      } catch (err: unknown) {
        toast.error('Cleaner Failed', getErrorMessage(err, 'Could not clean orphaned records.'));
        return false;
      }
    }
  };

  if (isLoading) {
    return <ConfigPageSkeleton />;
  }

  if (isError || !config) {
    return (
      <Card className="border-destructive/30 bg-destructive/5">
        <CardContent role="alert" className="p-10 text-center flex flex-col items-center justify-center gap-3 text-xs">
          <AlertTriangle size={28} className="text-destructive" />
          <p className="text-sm font-semibold text-destructive">Failed to load system configuration</p>
          <p className="text-muted-foreground max-w-md">
            {getErrorMessage(error, 'Configuration editing is disabled until live server values are loaded.')}
          </p>
          <Button size="xs" variant="outline" onClick={() => void refetch?.()}>
            <RefreshCw size={12} className="mr-1" /> Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const runtimePlatform = health?.data?.platform || config?.environment?.platform || 'Node.js';
  const runtimeVersion = health?.data?.nodeVersion || config?.infrastructure?.version || config?.environment?.version || 'N/A';
  const dbStatus = config?.database?.status || 'Unknown';
  const isOperational = dbStatus === 'Operational';
  const envProfile = config?.infrastructure?.environment || 'development';
  const corsOriginsDisplay = config?.security?.cors?.length
    ? config.security.cors.join(', ')
    : 'Not configured (ALLOWED_ORIGINS empty)';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-5 rounded-xl border border-border/60 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 bg-primary/10 text-primary border border-primary/20 rounded-xl flex items-center justify-center shrink-0">
            <Cpu size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">Core Infrastructure</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Runtime: {runtimePlatform} ({runtimeVersion}) • DB Status:{' '}
              <span className={isOperational ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-rose-500 font-semibold'}>
                {dbStatus}
              </span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            disabled={isUpdating}
            className="h-9 border-border/80 text-muted-foreground hover:text-foreground"
            onClick={() => setIsResetModalOpen(true)}
          >
            <RefreshCw size={14} className="mr-1.5" /> Reset Default
          </Button>
          <Button
            size="sm"
            disabled={isUpdating}
            className="h-9 font-medium shadow-xs"
            onClick={handleApply}
          >
            <Save size={14} className="mr-1.5" /> {isUpdating ? 'Saving...' : 'Apply Changes'}
          </Button>
        </div>
      </div>

      {hasUnsavedChanges && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-medium">
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0" />
            <span>You have unsaved configuration changes. Click &ldquo;Apply Changes&rdquo; to persist them.</span>
          </div>
          <Button size="xs" onClick={handleApply} disabled={isUpdating}>
            {isUpdating ? 'Saving...' : 'Save Now'}
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-border/60 bg-card shadow-xs overflow-hidden py-0 gap-0">
            <div className="p-5 border-b border-border/60 bg-muted/20">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-primary/10 text-primary rounded-lg flex items-center justify-center border border-primary/20">
                  <Globe size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Network & API Topology</h3>
                  <p className="text-[11px] text-muted-foreground">Read-only environment parameters managed via server `.env`</p>
                </div>
              </div>
            </div>
            <CardContent className="p-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">CORS Origin Matrix (Env)</label>
                  <Input
                    value={corsOriginsDisplay}
                    readOnly
                    disabled
                    className="bg-muted/30 border-border/60 text-xs font-medium text-muted-foreground cursor-not-allowed"
                  />
                  <p className="text-[10px] text-muted-foreground">Managed via server `ALLOWED_ORIGINS` environment variable.</p>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Environment Profile</label>
                  <Input
                    value={envProfile}
                    readOnly
                    disabled
                    className="bg-muted/30 border-border/60 text-xs font-medium text-muted-foreground cursor-not-allowed"
                  />
                  <p className="text-[10px] text-muted-foreground">Active `NODE_ENV` profile on the backend server.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card shadow-xs overflow-hidden py-0 gap-0">
            <div className="p-5 border-b border-border/60 bg-muted/20">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-violet-500/10 text-violet-600 dark:text-violet-400 rounded-lg flex items-center justify-center border border-violet-500/20">
                  <Shield size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Security & Access Controls</h3>
                  <p className="text-[11px] text-muted-foreground">Authentication tokens, request throttling, and availability</p>
                </div>
              </div>
            </div>
            <CardContent className="p-6 space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Primary JWT Secret</label>
                  <Input
                    type="password"
                    value="••••••••••••••••••••"
                    readOnly
                    disabled
                    className="bg-muted/30 border-border/60 text-xs font-medium text-muted-foreground cursor-not-allowed"
                  />
                  <p className="text-[10px] text-muted-foreground">Managed via `JWT_SECRET` env var (rotate on server & restart).</p>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Rate Limit Ceiling</label>
                  <div className="relative">
                    <Input
                      type="number"
                      min={1}
                      max={10000}
                      value={rateLimitInput}
                      onChange={(e) => setRateLimitInput(e.target.value)}
                      onBlur={() => {
                        const num = Number.parseInt(rateLimitInput, 10);
                        const clamped = Number.isNaN(num) ? serverValues.rateLimit : Math.min(10000, Math.max(1, num));
                        setRateLimitInput(String(clamped));
                      }}
                      className="bg-muted/40 border-border/80 text-xs font-medium text-foreground focus-visible:ring-1 focus-visible:ring-primary pr-20"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-muted-foreground font-mono">
                      REQ/MIN
                    </span>
                  </div>
                  <p className="text-[10px] text-emerald-600 dark:text-emerald-400">Applies dynamically within 10s (no restart required).</p>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-muted/30 rounded-xl border border-border/80 border-dashed">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-card border border-border rounded-lg flex items-center justify-center text-primary shadow-xs">
                    <Lock size={15} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">Whitelisted CORS Enforcement</h4>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {corsOriginsDisplay} • <span className="text-emerald-600 dark:text-emerald-400">Applies dynamically</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={corsEnabled}
                  aria-label="Toggle Whitelisted CORS Enforcement"
                  onClick={() => setCorsEnabled(!corsEnabled)}
                  className={`w-11 h-6 rounded-full relative p-0.5 transition-colors cursor-pointer shrink-0 ${corsEnabled ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full shadow-xs transition-transform ${corsEnabled ? 'translate-x-5' : 'translate-x-0'}`}></div>
                </button>
              </div>

              <div className="grid md:grid-cols-2 gap-3">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                  <div>
                    <span className="block text-xs font-bold text-foreground">Maintenance mode</span>
                    <span className="block text-[11px] text-muted-foreground">Pause client APIs with HTTP 503</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isMaintenanceMode}
                    aria-label="Maintenance mode"
                    onClick={() => {
                      if (!isMaintenanceMode) {
                        setIsMaintenanceConfirmOpen(true);
                      } else {
                        setIsMaintenanceMode(false);
                      }
                    }}
                    className={`w-11 h-6 rounded-full relative p-0.5 transition-colors cursor-pointer shrink-0 ${isMaintenanceMode ? 'bg-amber-500' : 'bg-muted-foreground/30'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full shadow-xs transition-transform ${isMaintenanceMode ? 'translate-x-5' : 'translate-x-0'}`}></div>
                  </button>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                  <div>
                    <span className="block text-xs font-bold text-foreground">Registration open</span>
                    <span className="block text-[11px] text-muted-foreground">Allow new member accounts</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isRegistrationOpen}
                    aria-label="Registration open"
                    onClick={() => setIsRegistrationOpen(!isRegistrationOpen)}
                    className={`w-11 h-6 rounded-full relative p-0.5 transition-colors cursor-pointer shrink-0 ${isRegistrationOpen ? 'bg-emerald-500' : 'bg-muted-foreground/30'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full shadow-xs transition-transform ${isRegistrationOpen ? 'translate-x-5' : 'translate-x-0'}`}></div>
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="border-border/60 bg-card shadow-xs p-5">
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-7 h-7 bg-muted rounded-md flex items-center justify-center text-muted-foreground">
                <Database size={15} />
              </div>
              <h3 className="text-xs font-bold uppercase text-foreground tracking-wider">Database Metrics</h3>
            </div>

            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-muted-foreground">Database Size</span>
                  <span className="text-xs font-bold text-foreground font-mono">{config?.database?.sizeMb ?? 0} MB</span>
                </div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-muted-foreground">Active Connections</span>
                  <span className="text-xs font-bold text-foreground font-mono">{config?.database?.activeConnections ?? 0}</span>
                </div>
                <p className="text-[10px] text-muted-foreground">Measured from the active PostgreSQL database.</p>
              </div>

              <div className="space-y-3.5 pt-3 border-t border-border/60">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-foreground">Automated Daily Backup</p>
                    <p className="text-[11px] text-muted-foreground">Stored metadata flag (external scheduler)</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoBackup}
                    aria-label="Toggle Automated Daily Backup"
                    onClick={() => setAutoBackup(!autoBackup)}
                    className={`w-9 h-5 rounded-full relative p-0.5 transition-colors cursor-pointer shrink-0 ${autoBackup ? 'bg-emerald-500' : 'bg-muted-foreground/30'}`}
                  >
                    <div className={`w-4 h-4 bg-white rounded-full shadow-xs transition-transform ${autoBackup ? 'translate-x-4' : 'translate-x-0'}`}></div>
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-foreground">Debug Verbosity</p>
                    <p className="text-[11px] text-muted-foreground">Stored flag for verbose diagnostics</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={debugMode}
                    aria-label="Toggle Debug Verbosity"
                    onClick={() => setDebugMode(!debugMode)}
                    className={`w-9 h-5 rounded-full relative p-0.5 transition-colors cursor-pointer shrink-0 ${debugMode ? 'bg-rose-500' : 'bg-muted-foreground/30'}`}
                  >
                    <div className={`w-4 h-4 bg-white rounded-full shadow-xs transition-transform ${debugMode ? 'translate-x-4' : 'translate-x-0'}`}></div>
                  </button>
                </div>
              </div>
            </div>
          </Card>

          <Card className="border-border/60 bg-card shadow-xs p-5">
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-7 h-7 bg-primary/10 rounded-md flex items-center justify-center text-primary">
                <Cpu size={15} />
              </div>
              <h3 className="text-xs font-bold uppercase text-foreground tracking-wider">Server Health</h3>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-muted-foreground">Memory</span><span className="font-semibold">{health?.data.memory.usagePercentage ?? 0}%</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">RSS</span><span className="font-semibold">{health?.data.memory.rssMB ?? 0} MB</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Uptime</span><span className="font-semibold">{health?.data.uptimeFormatted ?? '—'}</span></div>
            </div>
          </Card>

          <Card className="border-border/60 bg-card shadow-xs p-5">
            <h3 className="text-xs font-bold uppercase text-foreground tracking-wider mb-4">Infrastructure Cleaners</h3>
            <div className="space-y-2">
              <Button
                variant="outline"
                disabled={isPurging || isCleaning}
                className="w-full justify-start"
                onClick={() => setPendingCleaner('tokens')}
                aria-label="Purge expired tokens"
              >
                {isPurging ? 'Purging expired tokens...' : 'Purge expired tokens'}
              </Button>
              <Button
                variant="outline"
                disabled={isPurging || isCleaning}
                className="w-full justify-start"
                onClick={() => setPendingCleaner('orphans')}
                aria-label="Clean orphaned records"
              >
                {isCleaning ? 'Cleaning orphaned records...' : 'Clean orphaned records'}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <ConfirmModal
        isOpen={isMaintenanceConfirmOpen}
        onClose={() => setIsMaintenanceConfirmOpen(false)}
        onConfirm={() => {
          setIsMaintenanceMode(true);
        }}
        title="Enable Maintenance Mode"
        description="Enabling maintenance mode will pause all client APIs with HTTP 503 once you click Apply Changes. Continue?"
        confirmText="Enable Maintenance Mode"
        variant="warning"
      />

      <ConfirmModal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        onConfirm={confirmReset}
        title="Reset System Configuration"
        description="Are you sure you want to revert all infrastructure parameters to factory default values? You will still need to click Apply Changes to persist them."
        confirmText="Reset Defaults"
        variant="warning"
      />

      <ConfirmModal
        isOpen={pendingCleaner !== null}
        onClose={() => setPendingCleaner(null)}
        onConfirm={handleConfirmCleaner}
        title={pendingCleaner === 'tokens' ? 'Purge Expired Refresh Tokens' : 'Clean Orphaned Records'}
        description={
          pendingCleaner === 'tokens'
            ? 'This will permanently delete all expired refresh token records from the database. Continue?'
            : 'This will permanently remove orphaned word relations and review entries without a parent word. Continue?'
        }
        confirmText={pendingCleaner === 'tokens' ? 'Purge Tokens' : 'Clean Records'}
        variant="danger"
        isLoading={isPurging || isCleaning}
      />
    </div>
  );
};

export default SystemConfigPage;
