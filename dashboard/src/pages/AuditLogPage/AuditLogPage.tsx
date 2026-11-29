import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  Search,
  Database,
  Eye,
  RefreshCw,
  Download,
  ExternalLink,
} from 'lucide-react';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AuditTableSkeleton } from '@/components/ui/skeletons';
import ReModal from '@/components/ui/ReModal';
import Pagination from '@/components/common/Pagination';
import {
  useGetAuditLogsQuery,
  useGetArchiveLogsQuery,
  useLazyExportArchiveLogsQuery,
  useLazyExportAuditLogsQuery,
} from '@/store/api/auditApi';
import type { AuditLogItem, ArchiveRecordItem } from '@/store/api/auditApi';
import { useToast } from '@/components/ui/Toast';
import { downloadTextFile } from '@/utils/export';
import { getErrorMessage } from '@/utils/errors';

const ACTION_OPTIONS = [
  'USER_CREATE',
  'USER_UPDATE',
  'USER_DELETE',
  'USER_BAN',
  'USER_UNBAN',
  'USER_TOGGLE_STATUS',
  'USER_TOGGLE_VERIFY',
  'USER_UPDATE_ROLE',
  'USER_RESET_PASSWORD',
  'USER_RESET_SRS',
  'SESSION_REVOKE',
  'USER_REVOKE_ALL_SESSIONS',
  'WORD_CREATE',
  'WORD_UPDATE',
  'WORD_DELETE',
  'WORD_IMPORT',
  'WORD_TRANSFER_OWNERSHIP',
  'WORD_RESET_SRS',
  'WORD_RELATION_CREATE',
  'WORD_RELATION_DELETE',
  'WORD_APPROVE',
  'WORD_BATCH_APPROVE',
  'WORD_MODERATION_REJECT',
  'WORD_MODERATION_REQUEST_EDIT',
  'ARCHIVE_RESTORE',
  'ARCHIVE_PERMANENT_DELETE',
];

const TARGET_OPTIONS = [
  'USER',
  'WORD',
  'WORD_RELATION',
  'USER_SESSION',
  'ARCHIVE',
  'SYSTEM_CONFIG',
];

const AuditLogPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') || '';

  const [activeTab, setActiveTab] = useState<'audit' | 'archive'>('audit');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [searchInput, setSearchInput] = useState(urlSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(urlSearch);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [actionFilter, setActionFilter] = useState('ALL');
  const [targetFilter, setTargetFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | ArchiveRecordItem | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const { toast } = useToast();
  const [exportAuditLogs] = useLazyExportAuditLogsQuery();
  const [exportArchiveLogs] = useLazyExportArchiveLogsQuery();

  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setSearchInput(urlSearch);
    setDebouncedSearch(urlSearch);
    setPage(1);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const {
    data: auditData,
    isLoading: isAuditLoading,
    isFetching: isAuditFetching,
    refetch: refetchAudit,
  } = useGetAuditLogsQuery({
    page,
    limit,
    search: debouncedSearch || undefined,
    action: actionFilter,
    targetType: targetFilter,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  // Always fetch archive count/page (keep lightweight when inactive by limit=1)
  const {
    data: archiveData,
    isLoading: isArchiveLoading,
    isFetching: isArchiveFetching,
    refetch: refetchArchive,
  } = useGetArchiveLogsQuery({
    page: activeTab === 'archive' ? page : 1,
    limit: activeTab === 'archive' ? limit : 1,
  });

  const logs = auditData?.data || [];
  const auditMeta = auditData?.meta || { total: 0, totalPages: 1 };

  const archives = archiveData?.data || [];
  const archiveMeta = archiveData?.meta || { total: 0, totalPages: 1 };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return 'N/A';
    const num = Number(dateStr);
    const date = !isNaN(num) && num > 0 ? new Date(num) : new Date(dateStr);
    if (isNaN(date.getTime())) return 'N/A';
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const getActionBadgeClass = (action: string) => {
    if (action.includes('DELETE') || action.includes('REVOKE') || action.includes('BAN') || action.includes('REJECT')) {
      return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20';
    }
    if (action.includes('TOGGLE') || action.includes('UPDATE') || action.includes('RESET') || action.includes('EDIT')) {
      return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
    }
    return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
  };

  const handleRefresh = async () => {
    try {
      if (activeTab === 'audit') {
        await refetchAudit().unwrap();
      } else {
        await refetchArchive().unwrap();
      }
      toast.info('Logs Refreshed', 'Audit trail synchronized with server.');
    } catch (err: unknown) {
      toast.error('Refresh Failed', getErrorMessage(err, 'Could not refresh audit logs.'));
    }
  };

  const handleExportLogs = async () => {
    if (activeTab === 'audit') {
      try {
        const csv = await exportAuditLogs({
          search: debouncedSearch || undefined,
          action: actionFilter,
          targetType: targetFilter,
        }).unwrap();
        downloadTextFile(csv, 'lexinote_audit_logs');
        toast.success('Audit Logs Downloaded', 'Exported the filtered audit logs to CSV.');
      } catch (err: unknown) {
        toast.error('Export Failed', getErrorMessage(err, 'Unable to export audit logs.'));
      }
    } else {
      try {
        const csv = await exportArchiveLogs().unwrap();
        downloadTextFile(csv, 'lexinote_archive_logs');
        toast.success('Archive Logs Downloaded', 'Exported all archived records to CSV.');
      } catch (err: unknown) {
        toast.error('Export Failed', getErrorMessage(err, 'Unable to export archived records.'));
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <ShieldCheck className="text-primary" size={24} /> Audit Trail & System Logs
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Immutable system operation logs, security event traces, and archived records.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportLogs} className="h-9 gap-1.5">
            <Download size={14} /> Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isAuditFetching || isArchiveFetching}
            className="h-9 gap-1.5"
          >
            <RefreshCw size={14} className={isAuditFetching || isArchiveFetching ? 'animate-spin' : ''} /> Refresh Logs
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-between border-b border-border text-sm flex-wrap gap-2">
        <div className="flex">
          <button
            type="button"
            className={`py-2.5 px-5 border-b-2 font-medium transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'audit'
                ? 'border-primary text-primary font-bold'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
            onClick={() => {
              setActiveTab('audit');
              setPage(1);
            }}
          >
            <ShieldCheck size={16} /> Audit Trail ({auditMeta.total})
          </button>
          <button
            type="button"
            className={`py-2.5 px-5 border-b-2 font-medium transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'archive'
                ? 'border-primary text-primary font-bold'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
            onClick={() => {
              setActiveTab('archive');
              setPage(1);
            }}
          >
            <Database size={16} /> Archived Records ({archiveMeta.total})
          </button>
        </div>

        {activeTab === 'archive' && (
          <Link
            to="/dashboard/trash"
            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 pb-2"
          >
            Manage & Restore in Trash <ExternalLink size={12} />
          </Link>
        )}
      </div>

      {activeTab === 'audit' && (
        <Card className="border-border/60 bg-card shadow-xs overflow-hidden">
          <div className="p-4 border-b border-border/60 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative max-w-sm w-full group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors" size={15} />
                <Input
                  placeholder="Search audit trail by actor, action, target ID..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="w-full bg-muted/40 border-border/80 rounded-lg h-9 pl-9 pr-3 text-xs font-medium focus-visible:ring-1 focus-visible:ring-primary"
                />
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <select
                  aria-label="Filter by action type"
                  value={actionFilter}
                  onChange={(e) => {
                    setActionFilter(e.target.value);
                    setPage(1);
                  }}
                  className="bg-muted/40 border border-border/80 rounded-lg h-9 px-3 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="ALL">All Action Types</option>
                  {ACTION_OPTIONS.map((act) => (
                    <option key={act} value={act}>
                      {act}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by target type"
                  value={targetFilter}
                  onChange={(e) => {
                    setTargetFilter(e.target.value);
                    setPage(1);
                  }}
                  className="bg-muted/40 border border-border/80 rounded-lg h-9 px-3 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="ALL">All Target Types</option>
                  {TARGET_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-muted-foreground font-medium">Date range:</span>
              <Input
                type="date"
                aria-label="Audit start date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 w-36 text-xs bg-muted/30"
              />
              <span className="text-muted-foreground">to</span>
              <Input
                type="date"
                aria-label="Audit end date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 w-36 text-xs bg-muted/30"
              />
              {(startDate || endDate) && (
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                    setPage(1);
                  }}
                >
                  Reset Dates
                </Button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow className="border-border/60">
                  <TableHead className="px-6 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Log ID</TableHead>
                  <TableHead className="px-6 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Action Event</TableHead>
                  <TableHead className="px-6 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actor / Admin</TableHead>
                  <TableHead className="px-6 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Target</TableHead>
                  <TableHead className="px-6 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Timestamp</TableHead>
                  <TableHead className="px-6 py-3.5 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-border/60">
                {isAuditLoading ? (
                  <AuditTableSkeleton rows={5} />
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      No audit logs match current filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((log: AuditLogItem) => (
                    <TableRow key={log.id} className="hover:bg-muted/30 transition-colors">
                      <TableCell className="px-6 py-3.5 font-mono text-xs font-bold text-foreground">
                        #{log.id}
                      </TableCell>
                      <TableCell className="px-6 py-3.5">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${getActionBadgeClass(log.action)}`}>
                          {log.action}
                        </span>
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-xs font-medium text-foreground">
                        {log.actorEmail || `Actor #${log.actorId || 'System'}`}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 font-mono text-xs text-muted-foreground">
                        {log.targetType}{log.targetId ? ` #${log.targetId}` : ''}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 font-mono text-xs text-muted-foreground">
                        {formatDate(log.createdAt)}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedLog(log);
                            setIsDetailModalOpen(true);
                          }}
                          className="h-7 text-xs gap-1"
                        >
                          <Eye size={12} /> Inspect
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <Pagination
            page={page}
            totalPages={auditMeta.totalPages}
            onPageChange={setPage}
            totalItems={auditMeta.total}
            limit={limit}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
            }}
          />
        </Card>
      )}

      {activeTab === 'archive' && (
        <Card className="border-border/60 bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow className="border-border/60">
                  <TableHead className="px-6 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">ID</TableHead>
                  <TableHead className="px-6 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Original Model</TableHead>
                  <TableHead className="px-6 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Archived Date</TableHead>
                  <TableHead className="px-6 py-3.5 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">Record Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-border/60">
                {isArchiveLoading ? (
                  <AuditTableSkeleton rows={3} />
                ) : archives.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-32 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      No archived database records found.
                    </TableCell>
                  </TableRow>
                ) : (
                  archives.map((arch: ArchiveRecordItem) => (
                    <TableRow key={arch.id} className="hover:bg-muted/30 transition-colors">
                      <TableCell className="px-6 py-3.5 font-mono text-xs font-bold text-foreground">
                        #{arch.id}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-xs font-semibold text-primary">
                        {arch.fromModel || 'Word / User'}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 font-mono text-xs text-muted-foreground">
                        {formatDate(arch.createdAt)}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedLog(arch);
                            setIsDetailModalOpen(true);
                          }}
                          className="h-7 text-xs gap-1"
                        >
                          <Eye size={12} /> Inspect JSON
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <Pagination
            page={page}
            totalPages={archiveMeta.totalPages}
            onPageChange={setPage}
            totalItems={archiveMeta.total}
            limit={limit}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
            }}
          />
        </Card>
      )}

      {/* Single Inspect Detail Modal */}
      {selectedLog && (
        <ReModal
          isOpen={isDetailModalOpen}
          onClose={() => {
            setIsDetailModalOpen(false);
            setSelectedLog(null);
          }}
          title={'action' in selectedLog ? `Audit Event: ${selectedLog.action}` : `Archived Record: ${selectedLog.fromModel || 'Data'}`}
          description={'action' in selectedLog ? `Target: ${selectedLog.targetType || 'N/A'} (ID: ${selectedLog.targetId || 'N/A'})` : `Model: ${selectedLog.fromModel || 'N/A'}`}
          footer={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setIsDetailModalOpen(false);
                setSelectedLog(null);
              }}
            >
              Close
            </Button>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs bg-muted/30 p-3 rounded-lg border border-border/60">
              <div>
                <span className="text-muted-foreground block">Date & Time:</span>
                <span className="font-semibold text-foreground">{formatDate(selectedLog.createdAt)}</span>
              </div>
              {'ipAddress' in selectedLog && (
                <div>
                  <span className="text-muted-foreground block">IP Address:</span>
                  <span className="font-mono font-semibold text-foreground">{selectedLog.ipAddress || 'Internal'}</span>
                </div>
              )}
              {'actorEmail' in selectedLog && (
                <div className="col-span-2">
                  <span className="text-muted-foreground block">Actor:</span>
                  <span className="font-semibold text-foreground">
                    {selectedLog.actorEmail || `Actor #${selectedLog.actorId || 'System'}`}
                  </span>
                </div>
              )}
            </div>

            <div>
              <span className="text-xs font-semibold text-muted-foreground block mb-1">Payload / Changes:</span>
              <pre className="p-3 bg-muted/50 rounded-lg text-xs font-mono overflow-auto max-h-64 text-foreground border border-border/60">
                {JSON.stringify(
                  'details' in selectedLog
                    ? selectedLog.details
                    : 'originalRecord' in selectedLog
                    ? selectedLog.originalRecord
                    : {},
                  null,
                  2
                )}
              </pre>
            </div>
          </div>
        </ReModal>
      )}
    </div>
  );
};

export default AuditLogPage;
