import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Trash2,
  RotateCcw,
  Database,
  Eye,
  RefreshCw,
  User,
  BookOpen,
  Search,
  Download,
  CheckSquare,
  Square,
  Copy,
  KeyRound,
} from 'lucide-react';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { TrashTableSkeleton } from '@/components/ui/skeletons';
import ReModal from '@/components/ui/ReModal';
import ConfirmModal from '@/components/ui/ConfirmModal';
import {
  useGetArchiveLogsQuery,
  useRestoreArchiveRecordMutation,
  useDeleteArchiveRecordMutation,
  useLazyExportArchiveLogsQuery,
} from '@/store/api/auditApi';
import { useToast } from '@/components/ui/Toast';
import Tooltip from '@/components/ui/Tooltip';
import PageHeader from '@/components/common/PageHeader';
import Pagination from '@/components/common/Pagination';
import { downloadTextFile } from '@/utils/export';
import { getErrorMessage } from '@/utils/errors';

export interface ArchiveRecordItem {
  id: number;
  fromModel: string;
  originalRecordId?: number | string | { id?: number | string };
  originalRecord?: Record<string, unknown>;
  createdAt?: string;
}

const formatOriginalId = (originalRecordId: ArchiveRecordItem['originalRecordId']): string => {
  if (originalRecordId == null) return 'N/A';
  if (typeof originalRecordId === 'object' && 'id' in originalRecordId && originalRecordId.id != null) {
    return `Record #${originalRecordId.id}`;
  }
  return `Record #${String(originalRecordId)}`;
};

const TrashPage: React.FC = () => {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') || '';

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [searchInput, setSearchInput] = useState(urlSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(urlSearch);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [modelFilter, setModelFilter] = useState<'ALL' | 'Word' | 'User'>('ALL');
  const [selectedRecord, setSelectedRecord] = useState<ArchiveRecordItem | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [restoreConfirmRecord, setRestoreConfirmRecord] = useState<ArchiveRecordItem | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [bulkAction, setBulkAction] = useState<'restore' | 'delete' | null>(null);
  const [isBulkRunning, setIsBulkRunning] = useState(false);
  const [restoredCredentials, setRestoredCredentials] = useState<
    Array<{ email: string; temporaryPassword: string }>
  >([]);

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
      setSelectedIds([]);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching, isError, error, refetch } = useGetArchiveLogsQuery({
    page,
    limit,
    search: debouncedSearch || undefined,
    model: modelFilter === 'ALL' ? undefined : modelFilter,
  });

  const [restoreRecord] = useRestoreArchiveRecordMutation();
  const [deleteRecord] = useDeleteArchiveRecordMutation();
  const [exportArchiveLogs] = useLazyExportArchiveLogsQuery();

  const archives = (data?.data || []) as ArchiveRecordItem[];
  const meta = data?.meta || { total: 0, totalPages: 1 };

  const allSelectedOnPage = archives.length > 0 && archives.every((a) => selectedIds.includes(a.id));

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (allSelectedOnPage) {
      setSelectedIds([]);
    } else {
      setSelectedIds(archives.map((a) => a.id));
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied', `${label} copied to clipboard.`);
    } catch {
      toast.error('Copy Failed', 'Could not write to clipboard. Please copy manually.');
    }
  };

  const confirmRestore = async () => {
    if (!restoreConfirmRecord) return;
    const id = restoreConfirmRecord.id;
    const fallbackEmail =
      String((restoreConfirmRecord.originalRecord as Record<string, unknown> | undefined)?.email || `Archive #${id}`);
    setProcessingId(id);
    try {
      const res = await restoreRecord(id).unwrap();
      if (res?.temporaryPassword) {
        setRestoredCredentials([
          {
            email: res.restoredEmail || fallbackEmail,
            temporaryPassword: res.temporaryPassword,
          },
        ]);
      }
      toast.success(
        'Record Restored',
        `Archived ${res?.restoredModel || 'item'} re-inserted into active database.`
      );
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      setRestoreConfirmRecord(null);
    } catch (err: unknown) {
      toast.error('Restore Failed', getErrorMessage(err, 'Could not restore archived record.'));
      return false;
    } finally {
      setProcessingId(null);
    }
  };

  const confirmPermanentDelete = async () => {
    if (!deleteConfirmId) return;
    const id = deleteConfirmId;
    setProcessingId(id);
    try {
      await deleteRecord(id).unwrap();
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      setDeleteConfirmId(null);
      toast.info('Permanently Erased', 'Archive entry purged.');
    } catch (err: unknown) {
      toast.error('Purge Failed', getErrorMessage(err, 'Could not delete archive entry.'));
      return false;
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmBulkAction = async () => {
    if (!bulkAction || selectedIds.length === 0) return;
    setIsBulkRunning(true);
    let succeeded = 0;
    let failed = 0;
    const collectedCredentials: Array<{ email: string; temporaryPassword: string }> = [];
    try {
      for (const id of selectedIds) {
        try {
          if (bulkAction === 'restore') {
            const target = archives.find((a) => a.id === id);
            const fallbackEmail = String(
              (target?.originalRecord as Record<string, unknown> | undefined)?.email || `Archive #${id}`
            );
            const res = await restoreRecord(id).unwrap();
            if (res?.temporaryPassword) {
              collectedCredentials.push({
                email: res.restoredEmail || fallbackEmail,
                temporaryPassword: res.temporaryPassword,
              });
            }
          } else {
            await deleteRecord(id).unwrap();
          }
          succeeded += 1;
        } catch {
          failed += 1;
        }
      }
      setSelectedIds([]);
      setBulkAction(null);
      if (collectedCredentials.length > 0) {
        setRestoredCredentials(collectedCredentials);
      }
      if (failed > 0) {
        toast.info('Bulk Operation Partial', `${succeeded} succeeded, ${failed} failed.`);
      } else {
        toast.success('Bulk Operation Complete', `Processed ${succeeded} archive record(s).`);
      }
    } finally {
      setIsBulkRunning(false);
    }
  };

  const handleExport = async () => {
    try {
      const csv = await exportArchiveLogs({
        search: debouncedSearch || undefined,
        model: modelFilter === 'ALL' ? undefined : modelFilter,
      }).unwrap();
      downloadTextFile(csv, 'lexinote_trash_archives');
      toast.success('Archives Exported', 'Downloaded archived records CSV.');
    } catch (err: unknown) {
      toast.error('Export Failed', getErrorMessage(err, 'Could not export archived records.'));
    }
  };

  const handleRefresh = async () => {
    try {
      await refetch().unwrap();
      toast.info('Trash Refreshed', 'Archive records synchronized.');
    } catch (err: unknown) {
      toast.error('Refresh Failed', getErrorMessage(err, 'Could not refresh archive records.'));
    }
  };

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
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Database Trash & Archive Recovery"
        description="Inspect, filter, export, restore, or permanently purge soft-deleted records."
        icon={<Trash2 className="text-rose-500" size={22} />}
        action={
          <>
            <Button variant="outline" size="sm" onClick={handleExport} className="h-9 gap-1.5">
              <Download size={14} /> Export CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isFetching} className="h-9 gap-1.5">
              <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} /> Refresh Trash
            </Button>
          </>
        }
      />

      {/* JSON Payload Inspector Modal */}
      <ReModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title="Archived Payload Inspector"
        description={`Archive Record #${selectedRecord?.id} | Model: ${selectedRecord?.fromModel}`}
      >
        {selectedRecord && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/60">
              <div>
                <span className="text-muted-foreground">Original Model:</span>
                <span className="ml-2 font-bold text-foreground">{selectedRecord.fromModel}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Archived On:</span>
                <span className="ml-2 font-mono text-foreground">{formatDate(selectedRecord.createdAt)}</span>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                Original Record Data (JSON)
              </label>
              <pre className="p-3 rounded-lg bg-slate-950 text-emerald-400 font-mono text-[11px] overflow-x-auto max-h-60 border border-border/80">
                {JSON.stringify(selectedRecord.originalRecord || selectedRecord, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                size="sm"
                variant="outline"
                className="text-rose-600 hover:bg-rose-500/10"
                onClick={() => {
                  setIsDetailModalOpen(false);
                  setDeleteConfirmId(selectedRecord.id);
                }}
              >
                Permanently Delete
              </Button>
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1 font-semibold"
                onClick={() => {
                  setIsDetailModalOpen(false);
                  setRestoreConfirmRecord(selectedRecord);
                }}
              >
                <RotateCcw size={14} /> Restore to Database
              </Button>
            </div>
          </div>
        )}
      </ReModal>

      {/* Data Table */}
      <Card className="border-border/60 bg-card shadow-xs overflow-hidden py-0 gap-0">
        <div className="p-4 border-b border-border/60 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
              <Input
                placeholder="Search trash by word, email, name, or ID..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9 h-9 text-xs bg-muted/30"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex rounded-lg border border-border/80 p-0.5 bg-muted/30">
                {(['ALL', 'Word', 'User'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setModelFilter(m);
                      setPage(1);
                      setSelectedIds([]);
                    }}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                      modelFilter === m
                        ? 'bg-background text-foreground shadow-2xs font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {m === 'ALL' ? `All${modelFilter === 'ALL' ? ` (${meta.total})` : ''}` : m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-primary/10 border border-primary/20 text-xs">
              <span className="font-semibold text-primary flex items-center gap-1.5">
                <Database size={13} /> {selectedIds.length} record(s) selected
              </span>
              <div className="flex items-center gap-2">
                <Button size="xs" variant="outline" onClick={() => setBulkAction('restore')}>
                  <RotateCcw size={12} className="mr-1" /> Restore Selected
                </Button>
                <Button size="xs" variant="destructive" onClick={() => setBulkAction('delete')}>
                  <Trash2 size={12} className="mr-1" /> Purge Selected
                </Button>
                <Button size="xs" variant="ghost" onClick={() => setSelectedIds([])}>
                  Clear
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow className="border-border/60">
                <TableHead className="w-10 px-4 py-3.5">
                  <button
                    type="button"
                    aria-label="Select all archived records on page"
                    onClick={toggleSelectAll}
                    className="text-muted-foreground hover:text-primary cursor-pointer flex items-center"
                  >
                    {allSelectedOnPage ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} />}
                  </button>
                </TableHead>
                <TableHead className="px-4 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Archive ID</TableHead>
                <TableHead className="px-4 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Original Model</TableHead>
                <TableHead className="px-4 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Original Content / Identifier</TableHead>
                <TableHead className="px-4 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Deleted Timestamp</TableHead>
                <TableHead className="px-6 py-3.5 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">Recovery Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-border/60">
              {isLoading ? (
                <TrashTableSkeleton rows={4} />
              ) : isError ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center">
                    <div role="alert" className="flex flex-col items-center justify-center gap-2 text-xs">
                      <p className="font-semibold text-destructive">Failed to load archived records</p>
                      <p className="text-muted-foreground">{getErrorMessage(error, 'Could not fetch trash records.')}</p>
                      <Button size="xs" variant="outline" onClick={handleRefresh}>
                        Retry
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : archives.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Trash is empty. No deleted records match current filters.
                  </TableCell>
                </TableRow>
              ) : (
                archives.map((arch: ArchiveRecordItem) => {
                  const payload = (arch.originalRecord || {}) as Record<string, string>;
                  const identifier =
                    payload.word ||
                    payload.email ||
                    payload.fullName ||
                    formatOriginalId(arch.originalRecordId);
                  const isRowBusy = processingId === arch.id;
                  const isSelected = selectedIds.includes(arch.id);

                  return (
                    <TableRow key={arch.id} className="hover:bg-muted/30 transition-colors">
                      <TableCell className="px-4 py-3.5">
                        <button
                          type="button"
                          aria-label={`Select archive record ${arch.id}`}
                          onClick={() => toggleSelect(arch.id)}
                          className="text-muted-foreground hover:text-primary cursor-pointer flex items-center"
                        >
                          {isSelected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} />}
                        </button>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 font-mono text-xs font-bold text-foreground">
                        #{arch.id}
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-mono ${
                            arch.fromModel === 'Word'
                              ? 'border-blue-500/30 text-blue-500 bg-blue-500/10'
                              : 'border-purple-500/30 text-purple-500 bg-purple-500/10'
                          }`}
                        >
                          {arch.fromModel === 'Word' ? <BookOpen size={10} className="mr-1 inline" /> : <User size={10} className="mr-1 inline" />}
                          {arch.fromModel || 'Record'}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-xs font-medium text-foreground">
                        {identifier}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 font-mono text-xs text-muted-foreground">
                        {formatDate(arch.createdAt)}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedRecord(arch);
                              setIsDetailModalOpen(true);
                            }}
                            className="h-7 text-xs gap-1"
                          >
                            <Eye size={12} /> Inspect
                          </Button>
                          <Tooltip content="Restore Record to Database" side="top">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setRestoreConfirmRecord(arch)}
                              disabled={isRowBusy}
                              className="h-7 text-xs text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10 gap-1 font-semibold"
                            >
                              <RotateCcw size={12} className={isRowBusy ? 'animate-spin' : ''} /> Restore
                            </Button>
                          </Tooltip>

                          <Tooltip content="Permanently Delete Record" side="top">
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Permanently delete archive record #${arch.id}`}
                              onClick={() => setDeleteConfirmId(arch.id)}
                              disabled={isRowBusy}
                              className="h-7 text-xs text-rose-500 hover:bg-rose-500/10"
                            >
                              <Trash2 size={12} />
                            </Button>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <Pagination
          page={page}
          totalPages={meta.totalPages}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            setSelectedIds([]);
          }}
          totalItems={meta.total}
          limit={limit}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
            setSelectedIds([]);
          }}
        />
      </Card>

      <ConfirmModal
        isOpen={restoreConfirmRecord !== null}
        onClose={() => setRestoreConfirmRecord(null)}
        onConfirm={confirmRestore}
        title="Restore Archived Record"
        description={`Re-insert archived ${restoreConfirmRecord?.fromModel || 'record'} #${restoreConfirmRecord?.id || ''} back into the live database?`}
        confirmText="Restore Record"
        variant="primary"
        isLoading={processingId !== null}
      />

      <ConfirmModal
        isOpen={deleteConfirmId !== null}
        onClose={() => setDeleteConfirmId(null)}
        onConfirm={confirmPermanentDelete}
        title="Permanently Delete Record"
        description="Are you sure you want to permanently delete this archive record? This CANNOT be undone."
        confirmText="Permanently Delete"
        variant="danger"
        isLoading={processingId !== null}
      />

      <ConfirmModal
        isOpen={bulkAction !== null}
        onClose={() => setBulkAction(null)}
        onConfirm={handleConfirmBulkAction}
        title={bulkAction === 'restore' ? `Restore ${selectedIds.length} Records` : `Purge ${selectedIds.length} Records`}
        description={
          bulkAction === 'restore'
            ? `Attempt to restore ${selectedIds.length} selected archive record(s) into the live database?`
            : `Permanently delete ${selectedIds.length} selected archive record(s)? This CANNOT be undone.`
        }
        confirmText={bulkAction === 'restore' ? 'Restore Selected' : 'Purge Selected'}
        variant={bulkAction === 'restore' ? 'primary' : 'danger'}
        isLoading={isBulkRunning}
      />

      <ReModal
        isOpen={restoredCredentials.length > 0}
        onClose={() => setRestoredCredentials([])}
        title="Restored User Temporary Passwords"
        description="Save or share these one-time temporary passwords now. They will not be displayed again after closing this dialog."
        footer={
          <>
            {restoredCredentials.length > 1 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  void copyToClipboard(
                    restoredCredentials.map((c) => `${c.email}: ${c.temporaryPassword}`).join('\n'),
                    'All restored credentials'
                  )
                }
              >
                <Copy size={13} className="mr-1.5" /> Copy All
              </Button>
            )}
            <Button size="sm" onClick={() => setRestoredCredentials([])}>
              Done
            </Button>
          </>
        }
      >
        <div className="space-y-2.5 text-xs">
          {restoredCredentials.map((cred) => (
            <div
              key={`${cred.email}-${cred.temporaryPassword}`}
              className="flex items-center justify-between gap-3 p-3 rounded-lg border border-amber-500/30 bg-amber-500/5"
            >
              <div className="min-w-0">
                <p className="font-semibold text-foreground flex items-center gap-1.5 truncate">
                  <KeyRound size={13} className="text-amber-500 shrink-0" />
                  {cred.email}
                </p>
                <p className="font-mono text-xs text-amber-700 dark:text-amber-300 mt-1 select-all">
                  {cred.temporaryPassword}
                </p>
              </div>
              <Button
                size="xs"
                variant="outline"
                onClick={() => void copyToClipboard(cred.temporaryPassword, `Password for ${cred.email}`)}
                className="shrink-0 gap-1"
              >
                <Copy size={12} /> Copy
              </Button>
            </div>
          ))}
        </div>
      </ReModal>
    </div>
  );
};

export default TrashPage;
