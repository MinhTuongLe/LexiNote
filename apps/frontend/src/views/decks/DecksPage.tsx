import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Layers, Search, BookOpen, ArrowRight } from 'lucide-react';
import Card from '../../components/Card';
import CuteSelect from '../../components/CuteSelect';
import { useGetCuratedDecksQuery } from '../../store/apiSlice';
import { useDebounce } from '../../hooks/useDebounce';
import Button from '../../components/Button';
import DeckDetailModal from './DeckDetailModal';
import './DecksPage.css';

const DecksPage: React.FC = () => {
  const { t } = useTranslation();
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [activeDeckId, setActiveDeckId] = useState<number | null>(null);
  const [failedImageIds, setFailedImageIds] = useState<Set<number>>(new Set());

  const debouncedSearch = useDebounce(search, 300);

  const categoryOptions = [
    { value: 'ALL', label: t('decks.categories.all', 'All Categories') },
    { value: 'IELTS', label: t('decks.categories.ielts', 'IELTS Academic') },
    { value: 'TOEIC', label: t('decks.categories.toeic', 'TOEIC 800+') },
    { value: 'IT_TECH', label: t('decks.categories.it_tech', 'IT Tech & Software') },
    { value: 'TRAVEL', label: t('decks.categories.travel', 'Communication & Travel') },
    { value: 'GENERAL', label: t('decks.categories.general', 'Daily & General') },
  ];

  const { data: decksRes, isLoading, isError, refetch } = useGetCuratedDecksQuery(
    selectedCategory !== 'ALL' ? { category: selectedCategory, search: debouncedSearch } : { search: debouncedSearch }
  );

  const decks = decksRes?.data || [];

  const handleImageError = (deckId: number) => {
    setFailedImageIds((prev) => {
      const next = new Set(prev);
      next.add(deckId);
      return next;
    });
  };

  return (
    <div className="decks-page-container">
      <div className="decks-header">
        <div className="decks-header-title">
          <Layers size={28} style={{ color: 'var(--primary)' }} />
          {t('decks.title', 'Curated Vocabulary Decks')}
        </div>
        <p className="decks-header-subtitle">
          {t('decks.subtitle', 'Explore curated vocabulary collections for IELTS, TOEIC, IT Tech & Daily Conversation. Import into your personal library in one click!')}
        </p>
      </div>

      <div className="decks-filter-bar">
        <div className="decks-search-bar">
          <Search size={20} className="decks-search-icon" />
          <input
            type="text"
            placeholder={t('decks.search_placeholder', 'Search decks...')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <CuteSelect
          options={categoryOptions}
          value={selectedCategory}
          onChange={(val) => setSelectedCategory(val)}
          className="decks-category-select"
          align="right"
        />
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-muted)' }}>
          {t('decks.loading', 'Loading curated decks...')}
        </div>
      ) : isError ? (
        <Card className="empty-state-card" role="alert" style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
          <h3>{t('decks.load_error', 'Unable to load vocabulary decks')}</h3>
          <Button variant="outline" onClick={() => refetch()}>{t('common.retry', 'Retry')}</Button>
        </Card>
      ) : decks.length === 0 ? (
        <Card className="empty-state-card" style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
          <Layers size={48} style={{ color: 'var(--text-muted)', margin: '0 auto 1rem auto' }} />
          <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.125rem' }}>{t('decks.empty_title', 'No decks found')}</h3>
          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            {t('decks.empty_desc', 'No vocabulary decks match your current filter.')}
          </p>
        </Card>
      ) : (
        <div className="decks-grid">
          {decks.map((deck) => (
            <div
              key={deck.id}
              className="deck-card"
              onClick={() => setActiveDeckId(deck.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setActiveDeckId(deck.id);
                }
              }}
              role="button"
              tabIndex={0}
            >
              <div className="deck-cover-wrapper">
                {deck.coverImage && !failedImageIds.has(deck.id) ? (
                  <img
                    src={deck.coverImage}
                    alt={deck.title}
                    className="deck-cover-img"
                    loading="lazy"
                    onError={() => handleImageError(deck.id)}
                  />
                ) : (
                  <Layers size={48} style={{ opacity: 0.8 }} />
                )}
                <span className="deck-badge-category">
                  {t(`decks.categories.${deck.category.toLowerCase()}`, deck.category)}
                </span>
                {deck.level && <span className="deck-badge-level">{deck.level}</span>}
              </div>

              <div className="deck-card-body">
                <h4 className="deck-card-title">{deck.title}</h4>
                <p className="deck-card-description">
                  {deck.description || t('decks.default_description', 'A high-quality curated vocabulary deck.')}
                </p>
                <div className="deck-card-footer">
                  <span className="deck-word-count">
                    <BookOpen size={14} />
                    {t('decks.word_count', { count: deck.wordCount, defaultValue: `${deck.wordCount} Words` })}
                  </span>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                    {t('decks.view_and_import', 'View & Import')} <ArrowRight size={14} />
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <DeckDetailModal
        deckId={activeDeckId}
        isOpen={Boolean(activeDeckId)}
        onClose={() => setActiveDeckId(null)}
      />
    </div>
  );
};

export default DecksPage;
