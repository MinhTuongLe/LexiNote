import React, { useState } from 'react';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  User,
  BrainCircuit,
  X,
  Tag,
  Layers,
  Download,
  UserCheck,
  RotateCcw,
  Volume2,
  CheckSquare,
  Square,
  Upload,
  ShieldCheck,
} from 'lucide-react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { WordCardSkeleton } from '@/components/ui/skeletons';
import { useWords, type WordModerationFilter } from './useWords';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { useToast } from '@/components/ui/Toast';
import Tooltip from '@/components/ui/Tooltip';
import PageHeader from '@/components/common/PageHeader';
import Pagination from '@/components/common/Pagination';
import WordFormModal, { type WordFormValues } from './WordFormModal';
import WordRelationModal from './WordRelationModal';
import WordImportModal from './WordImportModal';
import TransferOwnershipModal from './TransferOwnershipModal';
import type { Word } from '@/store/api/wordsApi';
import { useLazyExportWordsQuery } from '@/store/api/wordsApi';
import { downloadTextFile } from '@/utils/export';
import { getErrorMessage } from '@/utils/errors';

const MODERATION_STATUSES: WordModerationFilter[] = ['ALL', 'APPROVED', 'PENDING', 'NEEDS_EDIT', 'REJECTED'];

const getModerationBadgeClass = (status?: string) => {
  switch (status) {
    case 'APPROVED':
      return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
    case 'PENDING':
      return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
    case 'NEEDS_EDIT':
      return 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20';
    case 'REJECTED':
      return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20';
    default:
      return 'bg-muted text-muted-foreground border-border';
  }
};

const WordLibraryPage: React.FC = () => {
  const {
    words,
    isLoading,
    isError,
    error,
    refetch,
    isImporting,
    search,
    debouncedSearch,
    setSearch,
    page,
    setPage,
    limit,
    setLimit,
    type,
    setType,
    moderationStatus,
    setModerationStatus,
    availableTypes,
    ownerId,
    setOwnerId,
    totalPages,
    totalWords,
    handleCreateWord,
    handleUpdateWord,
    handleDelete,
    handleTransferOwnership,
    handleAddRelation,
    handleDeleteRelation,
    handleResetWordSrs,
    handleBatchImport,
  } = useWords();

  const { toast } = useToast();
  const [exportWords] = useLazyExportWordsQuery();

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isRelationModalOpen, setIsRelationModalOpen] = useState(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<Word | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const [selectedWordIds, setSelectedWordIds] = useState<number[]>([]);
  const [bulkAction, setBulkAction] = useState<'delete' | 'resetSrs' | null>(null);
  const [isBulkRunning, setIsBulkRunning] = useState(false);

  const allSelectedOnPage =
    words.length > 0 && words.every((w) => selectedWordIds.includes(w.id));

  const toggleSelectWord = (id: number) => {
    setSelectedWordIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (allSelectedOnPage) {
      setSelectedWordIds([]);
    } else {
      setSelectedWordIds(words.map((w) => w.id));
    }
  };

  const handlePlayAudio = (url: string) => {
    try {
      const audio = new Audio(url);
      void audio.play().catch(() => {
        toast.error('Audio Playback Failed', 'Could not play pronunciation audio URL.');
      });
    } catch {
      toast.error('Invalid Audio URL', 'Could not initialize audio player.');
    }
  };

  const handleCreateTrigger = () => {
    setEditingWord(null);
    setIsFormModalOpen(true);
  };

  const handleEditTrigger = (word: Word) => {
    setEditingWord(word);
    setIsFormModalOpen(true);
  };

  const handleRelationTrigger = (word: Word) => {
    setEditingWord(word);
    setIsRelationModalOpen(true);
  };

  const handleTransferTrigger = (word: Word) => {
    setEditingWord(word);
    setIsTransferModalOpen(true);
  };

  const onConfirmFormSubmit = async (data: WordFormValues) => {
    setIsProcessing(true);
    try {
      if (editingWord) {
        await handleUpdateWord(editingWord.id, data);
        toast.success('Word Updated', `Updated "${data.word}" successfully.`);
      } else {
        await handleCreateWord({ ...data, ownerId });
        toast.success('Word Created', `Added "${data.word}" to the vocabulary library.`);
      }
      setIsFormModalOpen(false);
    } catch (err: unknown) {
      toast.error(
        editingWord ? 'Update Failed' : 'Create Failed',
        getErrorMessage(err, `Could not ${editingWord ? 'update' : 'create'} vocabulary entry.`)
      );
      throw err;
    } finally {
      setIsProcessing(false);
    }
  };

  const onConfirmTransfer = async (newOwnerId: number) => {
    if (!editingWord) return;
    setIsProcessing(true);
    try {
      await handleTransferOwnership(editingWord.id, newOwnerId);
      toast.success('Ownership Transferred', `"${editingWord.word}" reassigned to User #${newOwnerId}.`);
      setIsTransferModalOpen(false);
    } catch (err: unknown) {
      toast.error('Transfer Failed', getErrorMessage(err, 'Could not reassign word ownership.'));
      throw err;
    } finally {
      setIsProcessing(false);
    }
  };

  const onAddRelationSubmit = async (type: 'synonym' | 'antonym' | 'collocation', value: string) => {
    if (!editingWord) return;
    setIsProcessing(true);
    try {
      const created = await handleAddRelation(editingWord.id, type, value);
      toast.success('Relation Added', `Added ${type}: "${value}"`);
      setEditingWord((prev) =>
        prev
          ? {
              ...prev,
              relations: [...(prev.relations || []), created],
            }
          : null
      );
    } catch (err: unknown) {
      toast.error('Action Failed', getErrorMessage(err, 'Could not add word relation.'));
      throw err;
    } finally {
      setIsProcessing(false);
    }
  };

  const onDeleteRelationItem = async (relationId: number) => {
    try {
      await handleDeleteRelation(relationId);
      toast.success('Relation Deleted', 'Relation item removed.');
      setEditingWord((prev) =>
        prev
          ? {
              ...prev,
              relations: (prev.relations || []).filter((r) => r.id !== relationId),
            }
          : null
      );
    } catch (err: unknown) {
      toast.error('Action Failed', getErrorMessage(err, 'Could not delete relation.'));
    }
  };

  const handleResetSrsTrigger = (word: Word) => {
    setEditingWord(word);
    setIsResetModalOpen(true);
  };

  const onConfirmResetSrs = async () => {
    if (!editingWord) return;
    setIsProcessing(true);
    try {
      await handleResetWordSrs(editingWord.id);
      setIsResetModalOpen(false);
      toast.success('SRS Progress Reset', `SRS metrics for "${editingWord.word}" reset to New.`);
    } catch (err: unknown) {
      toast.error('Reset Failed', getErrorMessage(err, 'Could not reset SRS review progress.'));
      return false;
    } finally {
      setIsProcessing(false);
    }
  };

  const onConfirmDelete = async () => {
    if (!editingWord) return;
    setIsProcessing(true);
    try {
      await handleDelete(editingWord.id);
      setSelectedWordIds((prev) => prev.filter((id) => id !== editingWord.id));
      setIsDeleteModalOpen(false);
      toast.success('Word Removed', `"${editingWord.word}" archived and removed from registry.`);
    } catch (err: unknown) {
      toast.error('Delete Failed', getErrorMessage(err, 'Registry constraint prevented removal.'));
      return false;
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmBulkAction = async () => {
    if (!bulkAction || selectedWordIds.length === 0) return;
    setIsBulkRunning(true);
    let succeeded = 0;
    let failed = 0;
    try {
      for (const id of selectedWordIds) {
        try {
          if (bulkAction === 'delete') {
            await handleDelete(id);
          } else {
            await handleResetWordSrs(id);
          }
          succeeded += 1;
        } catch {
          failed += 1;
        }
      }
      setSelectedWordIds([]);
      setBulkAction(null);
      if (failed > 0) {
        toast.info('Bulk Action Partial', `${succeeded} succeeded, ${failed} failed.`);
      } else {
        toast.success('Bulk Action Complete', `Processed ${succeeded} selected word(s).`);
      }
    } finally {
      setIsBulkRunning(false);
    }
  };

  const onConfirmBatch = async (rawWords: string, defaultType?: string) => {
    try {
      const res = await handleBatchImport(rawWords, defaultType);
      const imported = res?.importedCount ?? 0;
      const skipped = res?.skippedCount ?? 0;
      const skippedMsg = skipped > 0 ? ` (${skipped} duplicates skipped)` : '';
      if (imported === 0 && skipped > 0) {
        toast.info('No New Words Imported', `All ${skipped} submitted entries already exist.`);
      } else {
        toast.success('Batch Import Complete', `Imported ${imported} lexical entries successfully${skippedMsg}.`);
      }
      setIsBatchModalOpen(false);
    } catch (err: unknown) {
      toast.error('Import Failed', getErrorMessage(err, 'Could not process batch word import.'));
      throw err;
    }
  };

  const handleExportWords = async (format: 'csv' | 'json') => {
    try {
      const content = await exportWords({
        search: debouncedSearch || undefined,
        type: type === 'all' ? undefined : type,
        ownerId,
        moderationStatus: moderationStatus === 'ALL' ? undefined : moderationStatus,
        format,
      }).unwrap();
      downloadTextFile(
        content,
        'lexinote_word_library',
        format === 'json' ? 'application/json;charset=utf-8;' : 'text/csv;charset=utf-8;'
      );
      toast.success('Export Successful', `Downloaded the filtered word library as ${format.toUpperCase()}.`);
    } catch (err: unknown) {
      toast.error('Export Failed', getErrorMessage(err, 'Could not download the word library.'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Word Library"
        description="Audit, create, and curate linguistic vocabulary repository & relations."
        action={
          <>
            <Button
              variant="outline"
              size="sm"
              className="h-9 font-medium border-border/80 text-muted-foreground hover:text-foreground"
              onClick={() => handleExportWords('csv')}
            >
              <Download size={14} className="mr-1.5" /> CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 font-medium border-border/80 text-muted-foreground hover:text-foreground"
              onClick={() => handleExportWords('json')}
            >
              <Download size={14} className="mr-1.5" /> JSON
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 font-medium border-border/80 text-muted-foreground hover:text-foreground"
              onClick={() => setIsBatchModalOpen(true)}
            >
              <Upload size={14} className="mr-1.5" /> Batch Import
            </Button>
            <Button
              size="sm"
              className="h-9 font-medium shadow-xs"
              onClick={handleCreateTrigger}
            >
              <Plus size={16} className="mr-1.5" /> Add Word
            </Button>
          </>
        }
      />

      {ownerId && (
        <div className="flex items-center justify-between p-3 rounded-xl border border-primary/30 bg-primary/10 text-primary text-xs font-semibold">
          <div className="flex items-center gap-2">
            <User size={16} />
            <span>Filtering words owned by User #{ownerId}</span>
          </div>
          <Button
            size="xs"
            variant="ghost"
            onClick={() => {
              setOwnerId(undefined);
              setSelectedWordIds([]);
            }}
            className="h-6 px-2 text-primary hover:bg-primary/20 gap-1"
          >
            <X size={12} /> Clear Filter
          </Button>
        </div>
      )}

      <WordFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        onSubmit={onConfirmFormSubmit}
        word={editingWord}
        availableTypes={availableTypes}
        isLoading={isProcessing}
      />

      <TransferOwnershipModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        onConfirm={onConfirmTransfer}
        word={editingWord}
        isLoading={isProcessing}
      />

      <WordRelationModal
        isOpen={isRelationModalOpen}
        onClose={() => setIsRelationModalOpen(false)}
        word={editingWord}
        onAddRelation={onAddRelationSubmit}
        onDeleteRelation={onDeleteRelationItem}
        isLoading={isProcessing}
      />

      <WordImportModal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        onImport={onConfirmBatch}
        isLoading={isImporting}
      />

      <ConfirmModal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        onConfirm={onConfirmResetSrs}
        title="Reset SRS Review Progress"
        description={`Are you sure you want to reset SRS progress for "${editingWord?.word}"? The review intervals and counters will be reset back to New word state.`}
        confirmText="Reset SRS"
        variant="warning"
        isLoading={isProcessing}
      />

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={onConfirmDelete}
        title="Confirm Word Removal"
        description={`Are you sure you want to archive and remove "${editingWord?.word}" from the active database registry?`}
        confirmText="Remove Word"
        variant="danger"
        isLoading={isProcessing}
      />

      <ConfirmModal
        isOpen={bulkAction !== null}
        onClose={() => setBulkAction(null)}
        onConfirm={handleConfirmBulkAction}
        title={bulkAction === 'delete' ? `Delete ${selectedWordIds.length} Selected Words` : `Reset SRS for ${selectedWordIds.length} Words`}
        description={
          bulkAction === 'delete'
            ? `Archive and remove ${selectedWordIds.length} selected word(s) from the active registry?`
            : `Reset SRS learning progress back to New for ${selectedWordIds.length} selected word(s)?`
        }
        confirmText={bulkAction === 'delete' ? 'Delete Selected' : 'Reset SRS'}
        variant={bulkAction === 'delete' ? 'danger' : 'warning'}
        isLoading={isBulkRunning}
      />

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left Sidebar Filters */}
        <div className="w-full lg:w-64 space-y-4 shrink-0">
          <Card className="border-border/60 bg-card p-4 shadow-xs rounded-xl space-y-4">
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <Layers size={14} className="text-primary" /> Lexical Category
            </h3>
            <div className="space-y-1">
              {availableTypes.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setType(t);
                    setSelectedWordIds([]);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    type === t
                      ? 'bg-primary/10 text-primary font-bold shadow-2xs border border-primary/20'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <span className="capitalize">{t}</span>
                  {type === t && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                </button>
              ))}
            </div>
          </Card>

          <Card className="border-border/60 bg-card p-4 shadow-xs rounded-xl space-y-4">
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck size={14} className="text-primary" /> Moderation Status
            </h3>
            <div className="space-y-1">
              {MODERATION_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setModerationStatus(st);
                    setSelectedWordIds([]);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    moderationStatus === st
                      ? 'bg-primary/10 text-primary font-bold shadow-2xs border border-primary/20'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <span>{st === 'ALL' ? 'All Statuses' : st.replace('_', ' ')}</span>
                  {moderationStatus === st && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                </button>
              ))}
            </div>
          </Card>
        </div>

        {/* Right Main Word Grid Section */}
        <div className="flex-1 space-y-4">
          <Card className="border-border/60 bg-card p-3 shadow-xs rounded-xl space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
                <Input
                  placeholder="Search vocabulary by keyword, definition, or example..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setSelectedWordIds([]);
                  }}
                  className="pl-9 h-10 bg-muted/20 border-border/60 text-xs font-medium text-foreground focus-visible:ring-1 focus-visible:ring-primary"
                />
              </div>

              {words.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border/60 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 cursor-pointer"
                >
                  {allSelectedOnPage ? <CheckSquare size={15} className="text-primary" /> : <Square size={15} />}
                  Select Page
                </button>
              )}
            </div>

            {selectedWordIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-primary/10 border border-primary/20 text-xs">
                <span className="font-semibold text-primary">{selectedWordIds.length} word(s) selected</span>
                <div className="flex items-center gap-2">
                  <Button size="xs" variant="outline" onClick={() => setBulkAction('resetSrs')}>
                    <RotateCcw size={12} className="mr-1" /> Reset SRS
                  </Button>
                  <Button size="xs" variant="destructive" onClick={() => setBulkAction('delete')}>
                    <Trash2 size={12} className="mr-1" /> Delete Selected
                  </Button>
                  <Button size="xs" variant="ghost" onClick={() => setSelectedWordIds([])}>
                    Clear
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {isLoading ? (
              <WordCardSkeleton count={4} />
            ) : isError ? (
              <div
                role="alert"
                className="col-span-full bg-destructive/5 border border-destructive/30 rounded-xl p-10 text-center space-y-2 text-xs"
              >
                <p className="font-semibold text-destructive">Failed to load vocabulary library</p>
                <p className="text-muted-foreground">
                  {getErrorMessage(error, 'Could not fetch vocabulary entries from the server.')}
                </p>
                <Button size="xs" variant="outline" onClick={() => void refetch()}>
                  Retry
                </Button>
              </div>
            ) : words.length === 0 ? (
              <div className="col-span-full bg-card border border-border/60 rounded-xl p-12 text-center text-muted-foreground text-xs">
                No vocabulary records matched your filter criteria.
              </div>
            ) : (
              words.map((word) => {
                const isSelected = selectedWordIds.includes(word.id);
                return (
                  <Card
                    key={word.id}
                    className={`border transition-all shadow-xs group overflow-hidden rounded-xl ${
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-border/60 bg-card hover:border-primary/40'
                    }`}
                  >
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <button
                            type="button"
                            aria-label={`Select ${word.word}`}
                            onClick={() => toggleSelectWord(word.id)}
                            className="mt-1 text-muted-foreground hover:text-primary cursor-pointer shrink-0"
                          >
                            {isSelected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} />}
                          </button>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-lg font-bold text-foreground tracking-tight group-hover:text-primary transition-colors">
                                {word.word}
                              </h3>
                              {word.phonetic && (
                                <span className="text-xs font-mono text-muted-foreground font-medium">
                                  {word.phonetic}
                                </span>
                              )}
                              {word.audioUrl && (
                                <Tooltip content="Play Pronunciation Audio" side="top">
                                  <button
                                    type="button"
                                    aria-label={`Play pronunciation for ${word.word}`}
                                    onClick={() => handlePlayAudio(word.audioUrl!)}
                                    className="w-6 h-6 rounded-md bg-primary/10 text-primary hover:bg-primary/20 flex items-center justify-center cursor-pointer"
                                  >
                                    <Volume2 size={12} />
                                  </button>
                                </Tooltip>
                              )}
                              <span className="px-2 py-0.5 rounded-md bg-muted text-muted-foreground text-[10px] font-semibold uppercase">
                                {word.type}
                              </span>
                              {word.moderationStatus && (
                                <Badge variant="outline" className={`text-[9px] py-0 px-1.5 ${getModerationBadgeClass(word.moderationStatus)}`}>
                                  {word.moderationStatus.replace('_', ' ')}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-1">
                              <User size={12} />
                              <button
                                type="button"
                                onClick={() => {
                                  setOwnerId(word.ownerId);
                                  setSelectedWordIds([]);
                                }}
                                className="hover:underline hover:text-foreground cursor-pointer"
                              >
                                Owner #{word.ownerId} ({word.owner?.fullName || 'User'})
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex gap-1 opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-within:opacity-100 transition-opacity shrink-0">
                          <Tooltip content="Transfer Word Ownership" side="top">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Transfer word ownership"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleTransferTrigger(word);
                              }}
                              className="h-7 w-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                            >
                              <UserCheck size={13} />
                            </Button>
                          </Tooltip>

                          <Tooltip content="Manage Relations (Synonyms/Antonyms)" side="top">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Manage word relations"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRelationTrigger(word);
                              }}
                              className="h-7 w-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                            >
                              <Tag size={13} />
                            </Button>
                          </Tooltip>

                          <Tooltip content="Edit Definition & Phonetics" side="top">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Edit definition and phonetics"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEditTrigger(word);
                              }}
                              className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted"
                            >
                              <Edit2 size={13} />
                            </Button>
                          </Tooltip>

                          <Tooltip content="Reset SRS Progress" side="top">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Reset SRS progress"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleResetSrsTrigger(word);
                              }}
                              className="h-7 w-7 text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10"
                            >
                              <RotateCcw size={13} />
                            </Button>
                          </Tooltip>

                          <Tooltip content="Delete Word" side="top">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Delete word"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingWord(word);
                                setIsDeleteModalOpen(true);
                              }}
                            >
                              <Trash2 size={13} />
                            </Button>
                          </Tooltip>
                        </div>
                      </div>

                      <div className="mb-3 space-y-2">
                        <div className="bg-muted/40 p-3.5 rounded-lg border border-border/60">
                          <p className="text-xs font-semibold text-foreground leading-relaxed">
                            {word.meaningVi || '(No definition provided)'}
                          </p>
                          {word.example && (
                            <p className="text-[11px] text-muted-foreground italic mt-1 leading-relaxed">
                              &ldquo;{word.example}&rdquo;
                            </p>
                          )}
                        </div>

                        {word.relations && word.relations.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {word.relations.map((rel) => (
                              <span
                                key={rel.id}
                                className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                                  rel.type === 'synonym'
                                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                    : rel.type === 'antonym'
                                    ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                                    : 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
                                }`}
                              >
                                <span className="uppercase text-[8px] opacity-70">{rel.type}:</span>
                                {rel.value}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {word.reviews?.[0] ? (
                        <div className="flex items-center justify-between text-[11px] font-mono p-2 rounded-lg bg-muted/20 border border-border/40">
                          <span className="flex items-center gap-1 text-purple-600 dark:text-purple-400 font-semibold">
                            <BrainCircuit size={12} /> EF: {word.reviews[0].easeFactor}
                          </span>
                          <span className="text-muted-foreground">
                            ✓ {word.reviews[0].correctCount} / ✗ {word.reviews[0].wrongCount}
                          </span>
                        </div>
                      ) : (
                        <div className="text-[10px] text-muted-foreground italic px-1">
                          New word (No SRS reviews yet)
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={(nextPage) => {
              setPage(nextPage);
              setSelectedWordIds([]);
            }}
            totalItems={totalWords}
            limit={limit}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setSelectedWordIds([]);
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default WordLibraryPage;
