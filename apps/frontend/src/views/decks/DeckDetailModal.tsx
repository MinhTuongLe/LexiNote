import React, { useMemo, useState } from 'react';
import Modal from '../../components/Modal';
import Button from '../../components/Button';
import { Layers, Check, Volume2, CheckSquare, Square } from 'lucide-react';
import { useGetDeckQuery, useGetSettingsQuery, useImportDeckMutation } from '../../store/apiSlice';
import { useCuteDialog } from '../../context/useCuteDialog';
import { useTranslation } from 'react-i18next';
import { speakText } from '../../utils/speech';

interface DeckDetailModalProps {
  deckId: number | null;
  isOpen: boolean;
  onClose: () => void;
}

const DeckDetailModal: React.FC<DeckDetailModalProps> = ({ deckId, isOpen, onClose }) => {
  const { data: deckRes, isLoading, isError, refetch } = useGetDeckQuery(deckId!, { skip: !deckId || !isOpen });
  const { data: settingsData } = useGetSettingsQuery();
  const [importDeck, { isLoading: isImporting }] = useImportDeckMutation();
  const [selection, setSelection] = useState<{ deckId: number | null; words: string[] }>({ deckId: null, words: [] });

  const { showAlert } = useCuteDialog();
  const { t } = useTranslation();

  const deck = deckRes?.data;

  const selectedWords = useMemo(() => {
    if (selection.deckId === deckId) return selection.words;
    return deck?.words?.map((word) => word.word) || [];
  }, [selection, deckId, deck]);

  const selectedSet = useMemo(() => new Set(selectedWords), [selectedWords]);
  const totalWords = deck?.words?.length || 0;
  const allSelected = totalWords > 0 && selectedSet.size === totalWords;

  const toggleSelectAll = () => {
    if (!deck?.words) return;
    setSelection({
      deckId,
      words: allSelected ? [] : deck.words.map((word) => word.word),
    });
  };

  const toggleWord = (wordText: string) => {
    const next = new Set(selectedSet);
    if (next.has(wordText)) next.delete(wordText);
    else next.add(wordText);
    setSelection({ deckId, words: Array.from(next) });
  };

  const handleClose = () => {
    setSelection({ deckId: null, words: [] });
    onClose();
  };

  const handleImportSelected = async () => {
    if (!deckId || selectedWords.length === 0) return;
    try {
      let totalImported = 0;
      if (allSelected) {
        const res = await importDeck({ id: deckId }).unwrap();
        totalImported = res.importedCount ?? 0;
      } else {
        const CHUNK_SIZE = 100;
        for (let i = 0; i < selectedWords.length; i += CHUNK_SIZE) {
          const chunk = selectedWords.slice(i, i + CHUNK_SIZE);
          const res = await importDeck({ id: deckId, words: chunk }).unwrap();
          totalImported += res.importedCount ?? 0;
        }
      }
      showAlert(
        t('common.success'),
        t('decks.import_success', {
          count: totalImported,
          defaultValue: `Successfully imported ${totalImported} words into your personal library!`,
        }),
        'success'
      );
      handleClose();
    } catch {
      showAlert(t('common.error'), t('decks.import_error', 'Could not import the vocabulary deck. Please try again!'), 'error');
    }
  };

  const importButtonLabel = allSelected
    ? t('decks.import_all_btn', { count: selectedWords.length, defaultValue: `1-Click Import All (${selectedWords.length})` })
    : t('decks.import_selected_btn', { count: selectedWords.length, defaultValue: `Import ${selectedWords.length} Selected Words` });

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={deck?.title || t('decks.modal_default_title', 'Vocabulary Deck')}>
      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-muted)' }}>
          {t('decks.detail_loading', 'Loading deck words...')}
        </div>
      ) : isError ? (
        <div role="alert" style={{ textAlign: 'center', padding: '2rem 0' }}>
          <p>{t('decks.detail_load_error', 'Unable to load deck details.')}</p>
          <Button variant="outline" onClick={() => refetch()}>{t('common.retry', 'Retry')}</Button>
        </div>
      ) : deck ? (
        <div className="deck-detail-content">
          <div className="deck-detail-header">
            <div style={{ width: 64, height: 64, borderRadius: 16, background: 'var(--secondary)', border: '3px solid var(--border)', boxShadow: '3px 3px 0px var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
              <Layers size={30} />
            </div>
            <div>
              <h3 style={{ margin: '0 0 4px 0', fontSize: '1.2rem', fontWeight: 800, color: 'var(--text)' }}>{deck.title}</h3>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>{deck.description}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                <span className="deck-badge-category" style={{ position: 'static' }}>
                  {t(`decks.categories.${deck.category.toLowerCase()}`, deck.category)}
                </span>
                {deck.level && <span className="deck-badge-level" style={{ position: 'static' }}>{deck.level}</span>}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: '0.9rem', fontWeight: 800, color: 'var(--text)' }}>
            <span>
              {t('decks.word_list_heading', {
                count: totalWords,
                selected: selectedWords.length,
                defaultValue: `${selectedWords.length} / ${totalWords} words selected:`,
              })}
            </span>
            <button
              type="button"
              onClick={toggleSelectAll}
              style={{ background: 'none', border: 'none', color: 'var(--primary-dark)', fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer', textDecoration: 'underline' }}
            >
              {allSelected
                ? t('decks.deselect_all', 'Deselect all')
                : t('decks.select_all', 'Select all')}
            </button>
          </div>

          <div className="deck-detail-words-list">
            {deck.words?.map((word, index) => {
              const isSelected = selectedSet.has(word.word);
              return (
                <div key={`${word.word}-${index}`} className={`deck-word-row ${isSelected ? 'selected' : ''}`}>
                  <button
                    type="button"
                    className="deck-word-select"
                    aria-label={t('decks.select_word_aria', { word: word.word, defaultValue: `Select ${word.word}` })}
                    aria-pressed={isSelected}
                    onClick={() => toggleWord(word.word)}
                  >
                    {isSelected ? <CheckSquare size={20} /> : <Square size={20} />}
                  </button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <span className="deck-word-title">{word.word}</span>
                      {word.phonetic && <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{word.phonetic}</span>}
                      <span className="deck-word-type">
                        {t(`library.word_types.${word.type}`, word.type)}
                      </span>
                      <button
                        type="button"
                        aria-label={t('decks.pronounce_word_aria', { word: word.word, defaultValue: `Pronounce ${word.word}` })}
                        onClick={() =>
                          speakText(word.word, {
                            voiceLang: settingsData?.audio?.voiceLang,
                            rate: settingsData?.audio?.rate,
                            pitch: settingsData?.audio?.pitch,
                            audioUrl: word.audioUrl,
                          })
                        }
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary)', padding: 2 }}
                      >
                        <Volume2 size={16} />
                      </button>
                    </div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)', marginTop: 2 }}>{word.meaningVi}</div>
                    {word.example && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic', marginTop: 2 }}>"{word.example}"</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 12, marginTop: 12 }}>
            <Button variant="secondary" onClick={handleClose}>{t('common.close', 'Close')}</Button>
            <Button
              variant="primary"
              onClick={handleImportSelected}
              isLoading={isImporting}
              disabled={selectedWords.length === 0 || isImporting}
            >
              <Check size={16} />
              {importButtonLabel}
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
};

export default DeckDetailModal;
