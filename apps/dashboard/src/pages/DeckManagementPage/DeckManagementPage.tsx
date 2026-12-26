import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Plus, Trash2, Edit2, Eye, Search, AlertTriangle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import PageHeader from '@/components/common/PageHeader';
import ConfirmModal from '@/components/ui/ConfirmModal';
import ReModal from '@/components/ui/ReModal';
import { WordCardSkeleton } from '@/components/ui/skeletons';
import {
  useCreateAdminDeckMutation,
  useDeleteAdminDeckMutation,
  useGetAdminDeckByIdQuery,
  useGetAdminDecksQuery,
  useUpdateAdminDeckMutation,
  type AdminDeck,
} from '@/store/api/decksApi';
import { analyzeDeckWords, formatDeckWords } from './deckUtils';
import { getErrorMessage } from '@/utils/errors';

const DECK_CATEGORIES = ['ALL', 'GENERAL', 'IELTS', 'TOEIC', 'BUSINESS', 'DAILY'];

const DeckManagementPage: React.FC = () => {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') || '';

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(urlSearch);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setSearchInput(urlSearch);
    setDebouncedSearch(urlSearch);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, error, refetch } = useGetAdminDecksQuery({
    category: categoryFilter === 'ALL' ? undefined : categoryFilter,
    search: debouncedSearch || undefined,
  });

  const [createDeck, { isLoading: isCreating }] = useCreateAdminDeckMutation();
  const [updateDeck, { isLoading: isUpdating }] = useUpdateAdminDeckMutation();
  const [deleteDeck, { isLoading: isDeleting }] = useDeleteAdminDeckMutation();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDeckId, setEditingDeckId] = useState<number | null>(null);
  const [inspectDeckId, setInspectDeckId] = useState<number | null>(null);
  const [deletingDeck, setDeletingDeck] = useState<AdminDeck | null>(null);
  const [brokenCoverIds, setBrokenCoverIds] = useState<number[]>([]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('GENERAL');
  const [level, setLevel] = useState('Intermediate');
  const [coverImage, setCoverImage] = useState('');
  const [rawWords, setRawWords] = useState('');

  const activeDetailId = inspectDeckId ?? editingDeckId;
  const {
    data: detailResp,
    isFetching: isFetchingDetail,
    isError: isDetailError,
    error: detailError,
    refetch: refetchDetail,
  } = useGetAdminDeckByIdQuery(activeDetailId || 0, { skip: !activeDetailId });

  // Hydrate edit form once deck detail loads
  const detailDeck = detailResp?.data;
  const [hydratedEditId, setHydratedEditId] = useState<number | null>(null);
  if (editingDeckId && detailDeck && detailDeck.id === editingDeckId && hydratedEditId !== editingDeckId) {
    setHydratedEditId(editingDeckId);
    setTitle(detailDeck.title || '');
    setDescription(detailDeck.description || '');
    setCategory(detailDeck.category || 'GENERAL');
    setLevel(detailDeck.level || 'Intermediate');
    setCoverImage(detailDeck.coverImage || '');
    setRawWords(formatDeckWords((detailDeck.words || []).map((w) => ({ ...w, type: w.type || 'noun' }))));
  }

  const parsedAnalysis = useMemo(() => analyzeDeckWords(rawWords), [rawWords]);

  const openCreateForm = () => {
    setEditingDeckId(null);
    setHydratedEditId(null);
    setTitle('');
    setDescription('');
    setCategory('GENERAL');
    setLevel('Intermediate');
    setCoverImage('');
    setRawWords('');
    setIsFormOpen(true);
  };

  const openEditForm = (deck: AdminDeck) => {
    setInspectDeckId(null);
    setEditingDeckId(deck.id);
    setHydratedEditId(null);
    setTitle(deck.title);
    setDescription(deck.description || '');
    setCategory(deck.category || 'GENERAL');
    setLevel(deck.level || 'Intermediate');
    setCoverImage(deck.coverImage || '');
    setRawWords('');
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    setEditingDeckId(null);
    setHydratedEditId(null);
  };

  const isEditDetailBlocked =
    Boolean(editingDeckId) && (isFetchingDetail || isDetailError || hydratedEditId !== editingDeckId);

  const handleSave = async () => {
    if (isEditDetailBlocked) {
      toast.error('Deck Not Loaded', 'Wait for the deck details to finish loading before saving.');
      return;
    }
    const words = parsedAnalysis.valid;
    if (!title.trim() || words.length === 0) {
      toast.error('Missing Deck Data', 'Add a title and at least one valid word row.');
      return;
    }
    if (words.length > 200) {
      toast.error('Word Limit Exceeded', 'A curated deck can contain at most 200 words.');
      return;
    }

    const isEditing = Boolean(editingDeckId);
    const payload = {
      title: title.trim(),
      description: isEditing ? description.trim() : description.trim() || undefined,
      category: (category.trim() || 'GENERAL').toUpperCase(),
      level: isEditing ? level.trim() : level.trim() || undefined,
      coverImage: isEditing ? coverImage.trim() : coverImage.trim() || undefined,
      words,
    };

    try {
      if (editingDeckId) {
        await updateDeck({ id: editingDeckId, data: payload }).unwrap();
        toast.success('Deck Updated', `"${title.trim()}" updated with ${words.length} words.`);
      } else {
        await createDeck(payload).unwrap();
        toast.success('Deck Created', `"${title.trim()}" created with ${words.length} words.`);
      }
      closeFormModal();
    } catch (err: unknown) {
      toast.error(
        editingDeckId ? 'Update Failed' : 'Create Failed',
        getErrorMessage(err, `Could not ${editingDeckId ? 'update' : 'create'} curated deck.`)
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDeck) return;
    try {
      await deleteDeck(deletingDeck.id).unwrap();
      toast.success('Deck Deleted', `"${deletingDeck.title}" removed successfully.`);
      setDeletingDeck(null);
    } catch (err: unknown) {
      toast.error('Delete Failed', getErrorMessage(err, 'Could not delete curated deck.'));
      return false;
    }
  };

  const decks = data?.data || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Deck Management"
        description="Create, inspect, and maintain curated vocabulary decks for learners."
        action={
          <Button onClick={openCreateForm}>
            <Plus size={15} className="mr-1.5" /> New Deck
          </Button>
        }
      />

      {/* Search & Category Filter Toolbar */}
      <Card className="border-border/60 bg-card shadow-xs">
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
            <Input
              placeholder="Search decks by title or description..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 h-9 text-xs bg-muted/30"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DECK_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'bg-muted/50 text-muted-foreground hover:text-foreground'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Create / Edit Modal */}
      <ReModal
        isOpen={isFormOpen}
        onClose={closeFormModal}
        maxWidthClassName="max-w-2xl"
        title={editingDeckId ? `Edit Curated Deck #${editingDeckId}` : 'Create Curated Deck'}
        description="Format: word | Vietnamese meaning | type | phonetic (opt) | example (opt) | audioUrl (opt)"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={closeFormModal} disabled={isCreating || isUpdating}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={isCreating || isUpdating || isEditDetailBlocked || parsedAnalysis.valid.length > 200}
            >
              {isCreating || isUpdating
                ? 'Saving...'
                : editingDeckId
                ? 'Save Deck Changes'
                : 'Create Deck'}
            </Button>
          </>
        }
      >
        {editingDeckId && isDetailError ? (
          <div role="alert" className="py-8 text-center space-y-3 text-xs">
            <p className="font-semibold text-destructive">Failed to load existing deck words</p>
            <p className="text-muted-foreground">
              {getErrorMessage(detailError, 'Saving is disabled until deck words are loaded so existing words are not overwritten.')}
            </p>
            <Button size="xs" variant="outline" onClick={() => void refetchDetail()}>
              Retry Load
            </Button>
          </div>
        ) : editingDeckId && isFetchingDetail && hydratedEditId !== editingDeckId ? (
          <p className="text-xs text-muted-foreground py-6 text-center">Loading deck words...</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase text-muted-foreground">Deck Title *</label>
                <Input aria-label="Deck title" placeholder="Deck title" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase text-muted-foreground">Category</label>
                <Input aria-label="Deck category" placeholder="GENERAL, IELTS, TOEIC..." value={category} onChange={(e) => setCategory(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase text-muted-foreground">Level</label>
                <Input aria-label="Proficiency level" placeholder="Beginner, Intermediate, Advanced" value={level} onChange={(e) => setLevel(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase text-muted-foreground">Cover Image URL (Optional)</label>
                <Input aria-label="Cover image URL" placeholder="https://..." value={coverImage} onChange={(e) => setCoverImage(e.target.value)} />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-[11px] font-semibold uppercase text-muted-foreground">Description</label>
                <Input aria-label="Deck description" placeholder="Short description of this curated deck" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label className="text-[11px] font-semibold uppercase text-muted-foreground">
                  Curated Words * ({parsedAnalysis.valid.length}/200 valid)
                </label>
                {parsedAnalysis.invalidLines.length > 0 && (
                  <span className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                    <AlertTriangle size={12} /> {parsedAnalysis.invalidLines.length} malformed line(s) will be skipped
                  </span>
                )}
              </div>
              <Textarea
                aria-label="Curated words input"
                value={rawWords}
                onChange={(e) => setRawWords(e.target.value)}
                placeholder="serendipity | sự tình cờ may mắn | noun | /ˌser.ənˈdɪp.ə.ti/ | Finding that book was pure serendipity."
                rows={8}
                className="font-mono text-xs"
              />
              {parsedAnalysis.invalidLines.length > 0 && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300 space-y-1">
                  <p className="font-semibold">Malformed lines (need at least `word | meaning`):</p>
                  {parsedAnalysis.invalidLines.slice(0, 4).map((bad) => (
                    <p key={bad.line} className="font-mono truncate">
                      Line {bad.line}: {bad.content}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </ReModal>

      {/* Inspect Deck Detail Modal */}
      <ReModal
        isOpen={inspectDeckId !== null}
        onClose={() => setInspectDeckId(null)}
        maxWidthClassName="max-w-2xl"
        title={detailDeck?.title || `Deck #${inspectDeckId || ''}`}
        description={detailDeck ? `${detailDeck.category} · ${detailDeck.level || 'All Levels'} · ${detailDeck.words?.length ?? 0} words` : undefined}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setInspectDeckId(null)}>Close</Button>
            {detailDeck && (
              <Button size="sm" onClick={() => openEditForm(detailDeck)}>
                <Edit2 size={14} className="mr-1.5" /> Edit Deck
              </Button>
            )}
          </>
        }
      >
        {isFetchingDetail ? (
          <p className="text-xs text-muted-foreground py-8 text-center">Loading deck vocabulary...</p>
        ) : !detailDeck ? (
          <p className="text-xs text-muted-foreground py-8 text-center">Deck details unavailable.</p>
        ) : (
          <div className="space-y-4">
            {detailDeck.description && (
              <p className="text-xs text-muted-foreground">{detailDeck.description}</p>
            )}
            <div className="space-y-2">
              {(detailDeck.words || []).map((w, idx) => (
                <div key={`${w.word}-${idx}`} className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-foreground">{w.word}</span>
                    {w.phonetic && <span className="font-mono text-muted-foreground">{w.phonetic}</span>}
                    <Badge variant="outline" className="text-[10px] py-0">{w.type || 'noun'}</Badge>
                  </div>
                  <p className="text-foreground/90 font-medium">{w.meaningVi}</p>
                  {w.example && <p className="text-[11px] text-muted-foreground italic">&ldquo;{w.example}&rdquo;</p>}
                </div>
              ))}
              {(!detailDeck.words || detailDeck.words.length === 0) && (
                <p className="text-xs text-muted-foreground text-center py-6">No words in this deck.</p>
              )}
            </div>
          </div>
        )}
      </ReModal>

      <ConfirmModal
        isOpen={deletingDeck !== null}
        onClose={() => setDeletingDeck(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Curated Deck"
        description={`Are you sure you want to permanently delete "${deletingDeck?.title || ''}"?`}
        confirmText="Delete Deck"
        variant="danger"
        isLoading={isDeleting}
      />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <WordCardSkeleton count={6} />
        </div>
      ) : isError ? (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent role="alert" className="p-10 text-center flex flex-col items-center justify-center gap-2 text-xs">
            <p className="font-semibold text-destructive">Failed to load curated decks</p>
            <p className="text-muted-foreground">{getErrorMessage(error, 'Could not fetch decks from the server.')}</p>
            <Button size="xs" variant="outline" onClick={() => void refetch()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : decks.length === 0 ? (
        <Card className="border-border/60 bg-card/60 border-dashed">
          <CardContent className="p-12 text-center flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground mb-3">
              <BookOpen size={20} />
            </div>
            <h3 className="text-sm font-semibold text-foreground">No Curated Decks Found</h3>
            <p className="text-xs text-muted-foreground max-w-sm mt-1 mb-4">
              {debouncedSearch || categoryFilter !== 'ALL'
                ? 'Try clearing your search or category filter.'
                : 'Create structured vocabulary decks with curated words to help learners build their vocabulary.'}
            </p>
            <Button size="sm" onClick={openCreateForm}>
              <Plus size={14} className="mr-1.5" /> Create Deck
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {decks.map((deck) => (
            <Card key={deck.id} className="border-border/60 bg-card shadow-xs hover:border-primary/40 transition-all">
              <CardContent className="p-5 flex flex-col h-full">
                <div className="flex justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setInspectDeckId(deck.id)}
                    className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer group"
                  >
                    <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 overflow-hidden">
                      {deck.coverImage && !brokenCoverIds.includes(deck.id) ? (
                        <img
                          src={deck.coverImage}
                          alt={deck.title}
                          onError={() =>
                            setBrokenCoverIds((prev) => (prev.includes(deck.id) ? prev : [...prev, deck.id]))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <BookOpen size={18} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-foreground group-hover:text-primary transition-colors truncate">{deck.title}</h3>
                      <p className="text-xs text-muted-foreground">{deck.category} · {deck.level || 'All'}</p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Inspect ${deck.title}`} onClick={() => setInspectDeckId(deck.id)}>
                      <Eye size={14} />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit ${deck.title}`} onClick={() => openEditForm(deck)}>
                      <Edit2 size={14} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      aria-label={`Delete ${deck.title}`}
                      onClick={() => setDeletingDeck(deck)}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-4 line-clamp-2 flex-1">{deck.description || 'No description'}</p>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/40">
                  <p className="text-xs font-semibold text-primary">{deck.wordCount ?? 0} words</p>
                  <button
                    type="button"
                    onClick={() => setInspectDeckId(deck.id)}
                    className="text-[11px] font-semibold text-muted-foreground hover:text-primary cursor-pointer"
                  >
                    View Words →
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default DeckManagementPage;
