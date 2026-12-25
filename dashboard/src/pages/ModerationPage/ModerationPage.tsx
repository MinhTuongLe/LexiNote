import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  AlertCircle,
  Search,
  Sparkles,
  CheckSquare,
  Square,
  RefreshCw,
  Edit2,
  ThumbsUp,
  XCircle,
  HelpCircle,
  Download,
} from 'lucide-react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ModerationCardSkeleton } from '@/components/ui/skeletons';
import {
  useGetPendingModerationWordsQuery,
  useUpdateWordMutation,
  useApproveWordMutation,
  useRejectWordMutation,
  useRequestEditWordMutation,
  useBatchApproveWordsMutation,
  useBatchRejectWordsMutation,
} from '@/store/api/wordsApi';
import type { Word } from '@/store/api/wordsApi';
import { useToast } from '@/components/ui/Toast';
import ReModal from '@/components/ui/ReModal';
import Pagination from '@/components/common/Pagination';
import { exportToCSV } from '@/utils/export';
import { getErrorMessage } from '@/utils/errors';
import RejectModerationModal from './RejectModerationModal';
import RequestEditModal from './RequestEditModal';

type ModerationTab = 'PENDING' | 'NEEDS_EDIT' | 'REJECTED';
type ReasonFilter = 'ALL' | 'MISSING_EXAMPLE' | 'SHORT_MEANING';

const ModerationPage: React.FC = () => {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') || '';

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [statusTab, setStatusTab] = useState<ModerationTab>('PENDING');
  const [searchInput, setSearchInput] = useState(urlSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(urlSearch);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [qualityFilter, setQualityFilter] = useState<ReasonFilter>('ALL');
  const [selectedWordIds, setSelectedWordIds] = useState<number[]>([]);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [isEditApproving, setIsEditApproving] = useState(false);

  const [editingWord, setEditingWord] = useState<Word | null>(null);
  const [newMeaning, setNewMeaning] = useState('');
  const [newExample, setNewExample] = useState('');
  const [newPhonetic, setNewPhonetic] = useState('');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const [rejectingWord, setRejectingWord] = useState<Word | null>(null);
  const [requestingEditWord, setRequestingEditWord] = useState<Word | null>(null);
  const [isBulkRejectOpen, setIsBulkRejectOpen] = useState(false);
  const [bulkRejectReason, setBulkRejectReason] = useState('');

  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setSearchInput(urlSearch);
    setDebouncedSearch(urlSearch);
    setPage(1);
    setSelectedWordIds([]);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
      setSelectedWordIds([]);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching, isError, error, refetch } = useGetPendingModerationWordsQuery({
    page,
    limit,
    search: debouncedSearch || undefined,
    reason: qualityFilter === 'ALL' ? undefined : qualityFilter,
    status: statusTab,
  });

  const [updateWord] = useUpdateWordMutation();
  const [approveWordApi] = useApproveWordMutation();
  const [rejectWordApi, { isLoading: isRejecting }] = useRejectWordMutation();
  const [requestEditWordApi, { isLoading: isRequestingEdit }] = useRequestEditWordMutation();
  const [batchApproveWordsApi, { isLoading: isBatchApproving }] = useBatchApproveWordsMutation();
  const [batchRejectWordsApi, { isLoading: isBatchRejecting }] = useBatchRejectWordsMutation();

  const words = data?.data || [];
  const meta = data?.meta || { total: 0, page: 1, limit, totalPages: 1 };

  const handleStatusTabChange = (nextTab: ModerationTab) => {
    setStatusTab(nextTab);
    setPage(1);
    setSelectedWordIds([]);
  };

  const handleQualityFilterChange = (nextFilter: ReasonFilter) => {
    setQualityFilter(nextFilter);
    setPage(1);
    setSelectedWordIds([]);
  };

  const toggleSelectWord = (id: number) => {
    setSelectedWordIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (words.length > 0 && selectedWordIds.length === words.length) {
      setSelectedWordIds([]);
    } else {
      setSelectedWordIds(words.map((w: Word) => w.id));
    }
  };

  const handleApprove = async (word: Word) => {
    if (approvingId !== null) return;
    setApprovingId(word.id);
    try {
      await approveWordApi(word.id).unwrap();
      setSelectedWordIds((prev) => prev.filter((id) => id !== word.id));
      toast.success('Approved & Verified', `"${word.word}" passed moderation standards.`);
    } catch (err: unknown) {
      toast.error('Approval Failed', getErrorMessage(err, `Could not approve "${word.word}".`));
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectConfirm = async (reason: string) => {
    if (!rejectingWord) return;
    try {
      await rejectWordApi({ id: rejectingWord.id, reason }).unwrap();
      setSelectedWordIds((prev) => prev.filter((id) => id !== rejectingWord.id));
      toast.success('Word Rejected', `"${rejectingWord.word}" has been marked as REJECTED.`);
      setRejectingWord(null);
    } catch (err: unknown) {
      toast.error('Rejection Failed', getErrorMessage(err, `Could not reject "${rejectingWord.word}".`));
      throw err;
    }
  };

  const handleRequestEditConfirm = async (note: string) => {
    if (!requestingEditWord) return;
    try {
      await requestEditWordApi({ id: requestingEditWord.id, note }).unwrap();
      setSelectedWordIds((prev) => prev.filter((id) => id !== requestingEditWord.id));
      toast.success('Revision Requested', `Revision note sent to author of "${requestingEditWord.word}".`);
      setRequestingEditWord(null);
    } catch (err: unknown) {
      toast.error('Request Failed', getErrorMessage(err, `Could not request revision for "${requestingEditWord.word}".`));
      throw err;
    }
  };

  const handleBulkApprove = async () => {
    if (selectedWordIds.length === 0) return;
    try {
      const res = await batchApproveWordsApi(selectedWordIds).unwrap();
      toast.success('Batch Approved', `${res.approvedCount} lexical items approved.`);
      setSelectedWordIds([]);
    } catch (err: unknown) {
      toast.error('Batch Approve Failed', getErrorMessage(err, 'Could not approve selected items.'));
    }
  };

  const handleBulkReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedWordIds.length === 0 || !bulkRejectReason.trim()) return;
    try {
      const res = await batchRejectWordsApi({
        wordIds: selectedWordIds,
        reason: bulkRejectReason.trim(),
      }).unwrap();
      toast.success('Batch Rejected', `${res.rejectedCount} lexical items marked as REJECTED.`);
      setSelectedWordIds([]);
      setBulkRejectReason('');
      setIsBulkRejectOpen(false);
    } catch (err: unknown) {
      toast.error('Batch Reject Failed', getErrorMessage(err, 'Could not reject selected items.'));
    }
  };

  const handleExportModerationReport = () => {
    const exportData = words.map((w: Word) => ({
      ID: w.id,
      Word: w.word,
      Meaning: w.meaningVi,
      Type: w.type,
      Phonetic: w.phonetic || '',
      Example: w.example || '',
      ModerationStatus: w.moderationStatus || statusTab,
      FlagReason: w.flagReason || '',
      RejectReason: w.rejectReason || '',
      CreatedAt: w.createdAt,
    }));
    exportToCSV(exportData, `lexinote_moderation_${statusTab.toLowerCase()}`);
    toast.success('Report Downloaded', `Exported ${exportData.length} queue items from current page to CSV.`);
  };

  const handleConfirmEditAndApprove = async () => {
    if (!editingWord || !newMeaning.trim() || isEditApproving) return;
    setIsEditApproving(true);
    try {
      await updateWord({
        id: editingWord.id,
        data: {
          meaningVi: newMeaning.trim(),
          example: newExample.trim(),
          phonetic: newPhonetic.trim(),
        },
      }).unwrap();
      await approveWordApi(editingWord.id).unwrap();
      setSelectedWordIds((prev) => prev.filter((id) => id !== editingWord.id));
      setIsEditModalOpen(false);
      toast.success('Saved & Approved', `"${editingWord.word}" updated and approved.`);
    } catch (err: unknown) {
      toast.error('Save & Approve Failed', getErrorMessage(err, 'Could not update and approve word.'));
    } finally {
      setIsEditApproving(false);
    }
  };

  const handleRefresh = async () => {
    try {
      await refetch().unwrap();
      toast.info('Queue Refreshed', 'Moderation queue synchronized.');
    } catch (err: unknown) {
      toast.error('Refresh Failed', getErrorMessage(err, 'Could not refresh moderation queue.'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Sparkles className="text-amber-500" size={24} /> Content Moderation Queue
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Audit user-submitted vocabulary items, verify translations, request revisions, and enforce language standards.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportModerationReport} disabled={words.length === 0} className="h-9 gap-1.5">
            <Download size={14} /> Export Page CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isFetching} className="h-9 gap-1.5">
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} /> Refresh Queue
          </Button>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex border-b border-border text-sm">
        {(
          [
            { key: 'PENDING', label: 'Pending Review' },
            { key: 'NEEDS_EDIT', label: 'Needs Revision' },
            { key: 'REJECTED', label: 'Rejected' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => handleStatusTabChange(tab.key)}
            className={`py-2.5 px-5 border-b-2 font-medium transition-colors cursor-pointer ${
              statusTab === tab.key
                ? 'border-primary text-primary font-bold'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
            {statusTab === tab.key ? ` (${meta.total})` : ''}
          </button>
        ))}
      </div>

      {/* Edit & Approve Modal */}
      <ReModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={`Edit & Approve: ${editingWord?.word?.toUpperCase() || ''}`}
        description="Revise translation, phonetics, or example sentence and approve immediately."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setIsEditModalOpen(false)} disabled={isEditApproving}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleConfirmEditAndApprove} disabled={isEditApproving || !newMeaning.trim()}>
              {isEditApproving ? 'Saving & Approving...' : 'Save & Approve'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
              Vietnamese Meaning <span className="text-destructive">*</span>
            </label>
            <Input
              value={newMeaning}
              onChange={(e) => setNewMeaning(e.target.value)}
              placeholder="Enter accurate Vietnamese meaning"
              className="h-10 text-xs font-medium"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
              Phonetic (IPA)
            </label>
            <Input
              value={newPhonetic}
              onChange={(e) => setNewPhonetic(e.target.value)}
              placeholder="e.g. /ˌser.ənˈdɪp.ə.ti/"
              className="h-10 text-xs font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
              Example Sentence
            </label>
            <Input
              value={newExample}
              onChange={(e) => setNewExample(e.target.value)}
              placeholder="Add a clear contextual example sentence"
              className="h-10 text-xs font-medium"
            />
          </div>
        </div>
      </ReModal>

      {/* Bulk Reject Modal */}
      <ReModal
        isOpen={isBulkRejectOpen}
        onClose={() => setIsBulkRejectOpen(false)}
        title={`Reject ${selectedWordIds.length} Selected Entries`}
        description="Provide a shared rejection reason for all selected vocabulary submissions."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setIsBulkRejectOpen(false)} disabled={isBatchRejecting}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="bulk-reject-moderation-form"
              variant="destructive"
              size="sm"
              disabled={isBatchRejecting || !bulkRejectReason.trim()}
            >
              {isBatchRejecting ? 'Rejecting...' : `Reject (${selectedWordIds.length})`}
            </Button>
          </>
        }
      >
        <form id="bulk-reject-moderation-form" onSubmit={handleBulkReject} className="space-y-3">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
            Rejection Reason <span className="text-destructive">*</span>
          </label>
          <Input
            value={bulkRejectReason}
            onChange={(e) => setBulkRejectReason(e.target.value)}
            placeholder="e.g. Spam / Duplicate / Invalid definition"
            className="h-10 text-xs"
            required
          />
        </form>
      </ReModal>

      {/* Reject Modal */}
      <RejectModerationModal
        isOpen={!!rejectingWord}
        onClose={() => setRejectingWord(null)}
        onConfirm={handleRejectConfirm}
        word={rejectingWord}
        isLoading={isRejecting}
      />

      {/* Request Edit Modal */}
      <RequestEditModal
        isOpen={!!requestingEditWord}
        onClose={() => setRequestingEditWord(null)}
        onConfirm={handleRequestEditConfirm}
        word={requestingEditWord}
        isLoading={isRequestingEdit}
      />

      {/* Moderation Controls & Bulk Actions */}
      <Card className="border-border/60 bg-card shadow-xs">
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-[240px]">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
              <Input
                placeholder="Search moderation queue by word, meaning, or author..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="bg-muted/40 border-border/80 h-9 pl-9 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-lg border border-border p-0.5 bg-muted/30 text-xs font-medium">
              <button
                type="button"
                onClick={() => handleQualityFilterChange('ALL')}
                className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                  qualityFilter === 'ALL' ? 'bg-background text-foreground font-bold shadow-2xs' : 'text-muted-foreground'
                }`}
              >
                All{qualityFilter === 'ALL' ? ` (${meta.total})` : ''}
              </button>
              <button
                type="button"
                onClick={() => handleQualityFilterChange('MISSING_EXAMPLE')}
                className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                  qualityFilter === 'MISSING_EXAMPLE' ? 'bg-background text-amber-500 font-bold shadow-2xs' : 'text-muted-foreground'
                }`}
              >
                Missing Examples
              </button>
              <button
                type="button"
                onClick={() => handleQualityFilterChange('SHORT_MEANING')}
                className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                  qualityFilter === 'SHORT_MEANING' ? 'bg-background text-rose-500 font-bold shadow-2xs' : 'text-muted-foreground'
                }`}
              >
                Short Meaning
              </button>
            </div>

            {selectedWordIds.length > 0 && (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  disabled={isBatchApproving}
                  className="h-9 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  onClick={handleBulkApprove}
                >
                  <ThumbsUp size={14} /> {isBatchApproving ? 'Approving...' : `Approve (${selectedWordIds.length})`}
                </Button>
                {statusTab !== 'REJECTED' && (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={isBatchRejecting}
                    className="h-9 gap-1.5 font-semibold"
                    onClick={() => setIsBulkRejectOpen(true)}
                  >
                    <XCircle size={14} /> Reject ({selectedWordIds.length})
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Moderation Queue Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ModerationCardSkeleton count={4} />
        </div>
      ) : isError ? (
        <div role="alert" className="p-10 text-center border border-destructive/30 rounded-xl bg-destructive/5 space-y-2 text-xs">
          <AlertCircle className="mx-auto text-destructive" size={28} />
          <h3 className="text-sm font-bold text-destructive">Failed to load moderation queue</h3>
          <p className="text-muted-foreground">{getErrorMessage(error, 'Could not fetch moderation entries.')}</p>
          <Button size="xs" variant="outline" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      ) : words.length === 0 ? (
        <div className="p-12 text-center border-2 border-dashed border-border/80 rounded-xl bg-card">
          <CheckCircle2 className="mx-auto text-emerald-500 mb-2" size={32} />
          <h3 className="text-base font-bold text-foreground">
            {statusTab === 'PENDING' ? 'Moderation Queue Clear!' : `No ${statusTab.replace('_', ' ').toLowerCase()} entries`}
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            No lexical entries matched the current moderation status and filter criteria.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs px-1 text-muted-foreground">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="flex items-center gap-1.5 hover:text-foreground font-semibold cursor-pointer"
            >
              {selectedWordIds.length === words.length ? (
                <CheckSquare size={16} className="text-primary" />
              ) : (
                <Square size={16} />
              )}
              Select All on Page ({words.length})
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {words.map((w: Word) => {
              const isSelected = selectedWordIds.includes(w.id);
              const hasNoExample = !w.example || w.example.trim() === '';
              const isShortMeaning = !w.meaningVi || w.meaningVi.length < 5;

              return (
                <Card
                  key={w.id}
                  className={`border transition-all ${
                    isSelected
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-border/60 bg-card hover:border-border'
                  }`}
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggleSelectWord(w.id)}
                          aria-label={`Select ${w.word}`}
                          className="text-muted-foreground hover:text-primary cursor-pointer"
                        >
                          {isSelected ? <CheckSquare size={18} className="text-primary" /> : <Square size={18} />}
                        </button>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-foreground text-sm">{w.word}</span>
                            {w.phonetic && <span className="text-xs text-muted-foreground font-mono">{w.phonetic}</span>}
                            <Badge variant="outline" className="text-[10px] py-0 px-1.5">{w.type}</Badge>
                            {hasNoExample && (
                              <Badge variant="outline" className="text-[9px] py-0 border-amber-500/30 text-amber-500 bg-amber-500/10">Missing Ex</Badge>
                            )}
                            {isShortMeaning && (
                              <Badge variant="outline" className="text-[9px] py-0 border-rose-500/30 text-rose-500 bg-rose-500/10">Short Def</Badge>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-muted-foreground mt-0.5">{w.meaningVi || '(No meaning provided)'}</p>
                        </div>
                      </div>

                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Edit and approve ${w.word}`}
                          onClick={() => {
                            setEditingWord(w);
                            setNewMeaning(w.meaningVi || '');
                            setNewExample(w.example || '');
                            setNewPhonetic(w.phonetic || '');
                            setIsEditModalOpen(true);
                          }}
                          className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          title="Edit & Approve"
                        >
                          <Edit2 size={13} />
                        </Button>
                      </div>
                    </div>

                    {w.example ? (
                      <div className="p-2.5 rounded-lg bg-muted/30 border border-border/40 text-xs italic text-muted-foreground">
                        &ldquo;{w.example}&rdquo;
                      </div>
                    ) : (
                      <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1.5 font-medium">
                        <AlertCircle size={13} /> Example sentence missing
                      </div>
                    )}

                    {w.rejectReason && (
                      <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                        {statusTab === 'NEEDS_EDIT' ? 'Revision note: ' : 'Rejection reason: '}
                        {w.rejectReason}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-border/50 text-xs flex-wrap gap-2">
                      <span className="text-[10px] text-muted-foreground">
                        Owner: {w.owner?.fullName || `User #${w.ownerId}`}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {statusTab !== 'NEEDS_EDIT' && (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => setRequestingEditWord(w)}
                            className="h-7 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10 gap-1 font-semibold text-[11px]"
                          >
                            <HelpCircle size={12} /> Request Edit
                          </Button>
                        )}
                        {statusTab !== 'REJECTED' && (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => setRejectingWord(w)}
                            className="h-7 text-rose-600 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/10 gap-1 font-semibold text-[11px]"
                          >
                            <XCircle size={12} /> Reject
                          </Button>
                        )}
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={approvingId === w.id}
                          onClick={() => handleApprove(w)}
                          className="h-7 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10 gap-1 font-semibold text-[11px]"
                        >
                          <CheckCircle2 size={12} /> {approvingId === w.id ? 'Approving...' : 'Approve Entry'}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Pagination
            page={page}
            totalPages={meta.totalPages}
            onPageChange={(nextPage) => {
              setPage(nextPage);
              setSelectedWordIds([]);
            }}
            totalItems={meta.total}
            limit={limit}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
              setSelectedWordIds([]);
            }}
          />
        </div>
      )}
    </div>
  );
};

export default ModerationPage;
