import React, { useState, useEffect, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import Card from '../components/Card';
import Button from '../components/Button';
import Modal from '../components/Modal';
import WordForm from '../components/WordForm';
import {
  Search, Trash2, RotateCcw, CheckSquare, Square,
  Pencil, Download, Loader2, Plus, Upload, Volume2,
} from 'lucide-react';
import {
  useGetWordsQuery,
  useLazyGetWordsQuery,
  useDeleteWordMutation,
  useDeleteBulkWordsMutation,
  useUpdateWordMutation,
  useResetProgressMutation,
  useGetSettingsQuery,
  useCreateWordMutation,
  useImportWordsMutation,
  useGetDashboardStatsQuery,
} from '../store/apiSlice';
import { useCuteDialog } from '../context/useCuteDialog';
import CuteSelect from '../components/CuteSelect';
import SkeletonWordCard from '../components/SkeletonWordCard';
import type { Word, CreateWordDTO, ImportedWord, CustomWordType } from '../types';
import { useTranslation } from 'react-i18next';
import { WORD_TYPES } from '../constants/wordTypes';
import { speakText } from '../utils/speech';
import { getTypeLabel } from '../utils/wordUtils';
import { getApiErrorMessage } from '../utils/errorUtils';
import { useDebounce } from '../hooks/useDebounce';
import '../components/Skeleton.css';
import './Library.css';
import { getInitialLibraryStatus } from './libraryFilters';

const WordImport = lazy(() => import('../components/WordImport'));

const BULK_CHUNK_SIZE = 100;

const Library: React.FC = () => {
  const { data: settingsData } = useGetSettingsQuery();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>(() => getInitialLibraryStatus(searchParams));
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [editingWord, setEditingWord] = useState<Word | null>(null);
  const { showAlert, showConfirm } = useCuteDialog();
  const { t } = useTranslation();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [loadedWords, setLoadedWords] = useState<Word[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const limit = 20;

  const { data: wordsData, isLoading, isFetching, isError, refetch } = useGetWordsQuery({
    page,
    limit,
    search: debouncedSearch,
    type: filterType,
    status: filterStatus,
  });
  const [triggerGetWords] = useLazyGetWordsQuery();
  const meta = wordsData?.meta;

  const [deleteWord] = useDeleteWordMutation();
  const [deleteBulkWords] = useDeleteBulkWordsMutation();
  const [updateWord, { isLoading: isUpdatingWord }] = useUpdateWordMutation();
  const [resetProgress] = useResetProgressMutation();
  const [createWord, { isLoading: isCreatingWord }] = useCreateWordMutation();
  const [importWords, { isLoading: isImportingApi }] = useImportWordsMutation();
  const { data: stats } = useGetDashboardStatsQuery();

  useEffect(() => {
    const nextStatus = getInitialLibraryStatus(searchParams);
    setFilterStatus((currentStatus) => {
      if (currentStatus === nextStatus) return currentStatus;
      setPage(1);
      setSelectedIds([]);
      return nextStatus;
    });
  }, [searchParams]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
    setSelectedIds([]);
  };

  const handleStatusChange = (val: string) => {
    setFilterStatus(val);
    setPage(1);
    setSelectedIds([]);
  };

  const handleTypeChange = (val: string) => {
    setFilterType(val);
    setPage(1);
    setSelectedIds([]);
  };

  const handleDelete = async (id: number) => {
    showConfirm(t('library.delete_confirm_title'), t('library.delete_confirm_msg'), async () => {
      try {
        await deleteWord(id).unwrap();
        showAlert(t('library.delete_success_title'), t('library.delete_success_msg'), 'success');
        setLoadedWords((prev) => prev.filter((w) => w.id !== id));
        setSelectedIds((prev) => prev.filter((sid) => sid !== id));
      } catch (error: unknown) {
        showAlert(t('common.error'), getApiErrorMessage(error, t('common.error')), 'error');
      }
    });
  };

  const handleDeleteBulk = async () => {
    if (selectedIds.length === 0) return;
    const idsToDelete = [...selectedIds];

    showConfirm(
      t('library.delete_bulk_confirm_title'),
      t('library.delete_bulk_confirm_msg', { count: idsToDelete.length }),
      async () => {
        try {
          for (let i = 0; i < idsToDelete.length; i += BULK_CHUNK_SIZE) {
            const chunk = idsToDelete.slice(i, i + BULK_CHUNK_SIZE);
            await deleteBulkWords({ wordIds: chunk }).unwrap();
          }
          showAlert(t('library.delete_success_title'), t('library.delete_success_msg'), 'success');
          const deletedSet = new Set(idsToDelete);
          setLoadedWords((prev) => prev.filter((w) => !deletedSet.has(w.id)));
          setSelectedIds([]);
        } catch (error: unknown) {
          showAlert(t('common.error'), getApiErrorMessage(error, t('common.error')), 'error');
        }
      },
    );
  };

  const handleUpdate = async (data: CreateWordDTO) => {
    if (!editingWord) return;
    try {
      const updated = await updateWord({ id: editingWord.id, data }).unwrap();
      setLoadedWords((prev) => prev.map((w) => (w.id === editingWord.id ? { ...w, ...updated } : w)));
      showAlert(t('library.update_success_title'), t('library.update_success_msg'), 'success');
      setEditingWord(null);
    } catch (error: unknown) {
      showAlert(t('common.error'), getApiErrorMessage(error, t('common.error')), 'error');
    }
  };

  const handleAddWord = async (data: CreateWordDTO) => {
    try {
      await createWord(data).unwrap();
      setPage(1);
      showAlert(t('common.success'), t('dashboard.add_success'), 'success');
      setIsAddModalOpen(false);
    } catch (error: unknown) {
      showAlert(t('common.error'), getApiErrorMessage(error, t('dashboard.add_error')), 'error');
    }
  };

  const handleImport = async (words: ImportedWord[]) => {
    try {
      let totalImported = 0;
      for (let i = 0; i < words.length; i += BULK_CHUNK_SIZE) {
        const chunk = words.slice(i, i + BULK_CHUNK_SIZE);
        const res = await importWords(chunk).unwrap();
        totalImported += res.imported ?? chunk.length;
      }
      setPage(1);
      showAlert(t('common.success'), t('dashboard.import_success', { count: totalImported }), 'success');
      setIsImportModalOpen(false);
    } catch (error: unknown) {
      showAlert(t('common.error'), getApiErrorMessage(error, t('dashboard.import_error')), 'error');
    }
  };

  const exportToExcel = async () => {
    try {
      setIsExporting(true);
      const allWords: Word[] = [];
      let currentPage = 1;
      let totalPages = 1;

      do {
        const result = await triggerGetWords({
          page: currentPage,
          limit: 200,
          search: debouncedSearch,
          type: filterType,
          status: filterStatus,
        }).unwrap();
        if (result.data?.length) {
          allWords.push(...result.data);
        }
        totalPages = result.meta?.totalPages || 1;
        currentPage += 1;
      } while (currentPage <= totalPages);

      if (allWords.length === 0) {
        showAlert(t('common.info'), t('library.empty_library'), 'alert');
        return;
      }

      const dataToExport = allWords.map((w) => {
        const synonyms = w.relations?.filter((r) => r.type === 'synonym').map((r) => r.value).join(', ') || '';
        const antonyms = w.relations?.filter((r) => r.type === 'antonym').map((r) => r.value).join(', ') || '';
        return {
          Word: w.word,
          Meaning: w.meaningVi,
          Type: w.type,
          Phonetic: w.phonetic || '',
          AudioUrl: w.audioUrl || '',
          Synonyms: synonyms,
          Antonyms: antonyms,
          Example: w.example || '',
        };
      });

      const XLSX = await import('xlsx');
      const worksheet = XLSX.utils.json_to_sheet(dataToExport);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'MyWords');
      XLSX.writeFile(workbook, `LexiNote_Library_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (err) {
      console.error('Export failed:', err);
      showAlert(t('common.error'), getApiErrorMessage(err, t('common.error')), 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleReset = async (ids?: number[]) => {
    const targets = ids || selectedIds;
    if (targets.length === 0) return;

    showConfirm(
      t('library.reset_confirm_title'),
      t('library.reset_confirm_msg', { count: targets.length }),
      async () => {
        try {
          for (let i = 0; i < targets.length; i += BULK_CHUNK_SIZE) {
            await resetProgress(targets.slice(i, i + BULK_CHUNK_SIZE)).unwrap();
          }
          const resetSet = new Set(targets);
          setLoadedWords((prev) =>
            prev.map((w) => (resetSet.has(w.id) ? { ...w, reviews: [] } : w)),
          );
          showAlert(t('library.reset_success_title'), t('library.reset_success_msg'), 'success');
          setSelectedIds([]);
        } catch (error: unknown) {
          showAlert(t('common.error'), getApiErrorMessage(error, t('common.error')), 'error');
        }
      },
    );
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((sid) => sid !== id) : [...prev, id],
    );
  };

  useEffect(() => {
    if (wordsData?.data) {
      setLoadedWords((prev) => {
        if (page === 1) return wordsData.data;

        const updated = [...prev];
        wordsData.data.forEach((freshWord) => {
          const index = updated.findIndex((w) => w.id === freshWord.id);
          if (index !== -1) {
            updated[index] = freshWord;
          } else {
            updated.push(freshWord);
          }
        });
        return updated;
      });
    }
  }, [wordsData, page]);

  const statusOptions = [
    { value: 'all', label: t('library.status_all') },
    { value: 'new', label: t('library.status_new') },
    { value: 'learning', label: t('library.status_learning') },
    { value: 'mastered', label: t('library.status_mastered') },
  ];

  const wordTypeOptions = [
    { value: 'all', label: t('library.type_filter') },
    ...WORD_TYPES.map((type) => ({
      value: type.value,
      label: t(`library.word_types.${type.value}`),
    })),
    ...(settingsData?.wordTypes?.custom || []).map((type: CustomWordType) => ({
      value: type.value,
      label: type.label,
    })),
  ];

  const getSRSBadge = (word: Word) => {
    const review = word.reviews && word.reviews.length > 0 ? word.reviews[0] : null;
    if (!review || review.correctCount === 0) {
      return { label: t('library.status_new'), className: 'srs-badge new' };
    }
    if (review.correctCount >= 4 && review.interval >= 14) {
      return { label: t('library.status_mastered'), className: 'srs-badge mastered' };
    }
    return { label: t('library.status_learning'), className: 'srs-badge learning' };
  };

  const selectAll = () => {
    if (selectedIds.length === loadedWords.length && loadedWords.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(loadedWords.map((w) => w.id));
    }
  };

  const selectedSet = new Set(selectedIds);

  return (
    <div className="library-view">
      <div className="library-header">
        <div className="library-top-bar">
          <div className="library-title-group">
            <h2>{t('dashboard.library')}</h2>
            <p className="library-stats-hint">
              {stats?.totalWords ? t('dashboard.words_count', { count: stats.totalWords }) : t('dashboard.words_count_zero')}
            </p>
          </div>
          <div className="header-main-actions">
            <Button variant="primary" size="sm" onClick={() => setIsAddModalOpen(true)}>
              <Plus size={18} /> {t('dashboard.add_word')}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setIsImportModalOpen(true)}>
              <Upload size={18} /> {t('dashboard.import')}
            </Button>
          </div>
        </div>

        <div className="library-controls">
          <div className="search-bar">
            <Search size={20} />
            <input
              type="text"
              aria-label={t('common.search')}
              placeholder={t('common.search')}
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
          </div>
          <CuteSelect
            options={statusOptions}
            value={filterStatus}
            onChange={handleStatusChange}
            className="library-status-select"
            align="right"
          />
          <CuteSelect
            options={wordTypeOptions}
            value={filterType}
            onChange={handleTypeChange}
            className="library-type-select"
            align="right"
          />
        </div>

        <div className="selection-actions">
          <Button
            variant="outline"
            size="sm"
            onClick={exportToExcel}
            disabled={isExporting}
          >
            {isExporting ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
            {t('library.export')}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={selectAll}
            className="select-all-btn"
          >
            {selectedIds.length === loadedWords.length && loadedWords.length > 0 ? <CheckSquare size={18} /> : <Square size={18} />}
            {selectedIds.length === loadedWords.length && loadedWords.length > 0 ? t('library.deselect_all') : t('library.select_all')}
          </Button>

          {selectedIds.length > 0 && (
            <div className="bulk-actions animate-fade-in">
              <span className="selection-count">{t('library.selected_count', { count: selectedIds.length })}</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleReset()}
              >
                <RotateCcw size={16} /> {t('library.reset_progress', 'Reset progress')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDeleteBulk()}
                className="bulk-delete-btn"
              >
                <Trash2 size={16} /> {t('common.delete')}
              </Button>
            </div>
          )}
        </div>
      </div>

      {isLoading && page === 1 ? (
        <div className="library-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="word-card-wrapper">
              <SkeletonWordCard className="word-card-full" hasExampleBox={i % 2 === 0} />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="empty-state error-state" role="alert">
          <h3>{t('common.error')}</h3>
          <p>{t('library.load_error', 'Could not load your vocabulary. Please try again.')}</p>
          <Button variant="outline" onClick={() => refetch()}>{t('common.retry', 'Retry')}</Button>
        </div>
      ) : loadedWords.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🏜️</div>
          <h3>{t('library.no_results')}</h3>
          <p>{t('library.empty_library')}</p>
        </div>
      ) : (
        <div className="library-grid">
          {loadedWords.map((word) => {
            const isSelected = selectedSet.has(word.id);
            const synonyms = word.relations?.filter((r) => r.type === 'synonym').map((r) => r.value) || [];
            const antonyms = word.relations?.filter((r) => r.type === 'antonym').map((r) => r.value) || [];
            const badge = getSRSBadge(word);

            return (
              <div key={word.id} className={`word-card-wrapper ${isSelected ? 'selected' : ''}`}>
                <Card className="word-card-full">
                  <div className="word-card-top-bar">
                    <button
                      type="button"
                      className="select-card-btn"
                      aria-label={t('library.select_word_aria', { word: word.word, defaultValue: `Select ${word.word}` })}
                      onClick={(e) => { e.stopPropagation(); toggleSelect(word.id); }}
                    >
                      {isSelected ? (
                        <CheckSquare size={22} className="check-icon active" />
                      ) : (
                        <Square size={22} className="check-icon" />
                      )}
                    </button>
                    <div className="word-card-actions">
                      <button
                        type="button"
                        aria-label={t('library.listen_pronunciation', 'Listen to pronunciation')}
                        onClick={(e) => {
                          e.stopPropagation();
                          speakText(word.word, {
                            voiceLang: settingsData?.audio?.voiceLang,
                            rate: settingsData?.audio?.rate,
                            pitch: settingsData?.audio?.pitch,
                            audioUrl: word.audioUrl,
                          });
                        }}
                        className="icon-btn audio"
                        title={t('library.listen_pronunciation', 'Listen to pronunciation')}
                      >
                        <Volume2 size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label={t('library.edit_word_title', 'Edit this word')}
                        onClick={(e) => { e.stopPropagation(); setEditingWord(word); }}
                        className="icon-btn edit"
                        title={t('library.edit_word_title', 'Edit this word')}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label={t('library.reset_word_title', 'Reset this word')}
                        onClick={(e) => { e.stopPropagation(); handleReset([word.id]); }}
                        className="icon-btn reset"
                        title={t('library.reset_word_title', 'Reset this word')}
                      >
                        <RotateCcw size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label={t('library.delete_word_title', 'Delete this word')}
                        onClick={(e) => { e.stopPropagation(); handleDelete(word.id); }}
                        className="icon-btn delete"
                        title={t('library.delete_word_title', 'Delete this word')}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="word-main-info">
                    <div className="word-heading-row">
                      <h3 className="word-heading">{word.word}</h3>
                      {word.phonetic && <span className="word-phonetic">{word.phonetic}</span>}
                    </div>
                    <div className="word-badges-row">
                      <span className="type-badge">{getTypeLabel(word.type, t, settingsData)}</span>
                      <span className={badge.className}>{badge.label}</span>
                    </div>
                  </div>

                  <div className="word-card-body">
                    <p className="vi-meaning">{word.meaningVi}</p>
                    {(synonyms.length > 0 || antonyms.length > 0) && (
                      <div className="word-relations-box">
                        {synonyms.length > 0 && (
                          <div className="relation-row">
                            <span className="relation-label syn">{t('words.synonyms', 'Synonyms')}:</span>
                            <span className="relation-values">{synonyms.join(', ')}</span>
                          </div>
                        )}
                        {antonyms.length > 0 && (
                          <div className="relation-row">
                            <span className="relation-label ant">{t('words.antonyms', 'Antonyms')}:</span>
                            <span className="relation-values">{antonyms.join(', ')}</span>
                          </div>
                        )}
                      </div>
                    )}
                    {word.example && (
                      <div className="example-box">
                        <strong>{t('words.example_label')}:</strong>
                        <p>"{word.example}"</p>
                      </div>
                    )}
                  </div>
                </Card>
              </div>
            );
          })}

          {isFetching && page > 1 && Array.from({ length: 4 }).map((_, i) => (
            <div key={`skel-${i}`} className="word-card-wrapper">
              <SkeletonWordCard className="word-card-full" hasExampleBox={i % 2 === 0} />
            </div>
          ))}
        </div>
      )}

      {meta && page < meta.totalPages && (
        <div className="pagination-controls" style={{ display: 'flex', justifyContent: 'center', marginTop: '32px' }}>
          <Button
            variant="outline"
            onClick={() => setPage((p) => p + 1)}
            disabled={isFetching}
            className="load-more-btn"
            style={{ width: '200px' }}
          >
            {isFetching ? t('library.loading_more') : t('library.load_more')}
          </Button>
        </div>
      )}

      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={t('dashboard.add_word')}
      >
        <WordForm
          onSubmit={handleAddWord}
          onCancel={() => setIsAddModalOpen(false)}
          isLoading={isCreatingWord}
          customWordTypes={settingsData?.wordTypes?.custom}
        />
      </Modal>

      <Modal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title={t('dashboard.import')}
      >
        <Suspense fallback={<p>{t('common.loading')}</p>}>
          <WordImport
            onImport={handleImport}
            onCancel={() => setIsImportModalOpen(false)}
            isLoading={isImportingApi}
          />
        </Suspense>
      </Modal>

      <Modal
        isOpen={!!editingWord}
        onClose={() => setEditingWord(null)}
        title={`${t('common.edit')} ✨`}
      >
        {editingWord && (
          <WordForm
            initialData={editingWord}
            onSubmit={handleUpdate}
            onCancel={() => setEditingWord(null)}
            isLoading={isUpdatingWord}
            customWordTypes={settingsData?.wordTypes?.custom}
          />
        )}
      </Modal>
    </div>
  );
};

export default Library;
