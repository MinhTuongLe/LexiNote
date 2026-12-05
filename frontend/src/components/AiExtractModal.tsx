import React, { useState, useCallback } from 'react';
import Modal from './Modal';
import Button from './Button';
import CuteSelect from './CuteSelect';
import { Sparkles, Check, BookOpen } from 'lucide-react';
import { useAiExtractWordsMutation, useImportWordsMutation } from '../store/apiSlice';
import { useCuteDialog } from '../context/useCuteDialog';
import { useTranslation } from 'react-i18next';
import { normalizeWordType } from '../utils/wordTypeUtils';
import { getApiErrorMessage } from '../utils/errorUtils';
import { getTypeLabel } from '../utils/wordUtils';
import type { AiExtractedWord, ImportedWord } from '../types';
import './AiExtractModal.css';

interface AiExtractModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const MAX_WORD_COUNTS = [5, 10, 15, 20] as const;
const MIN_TEXT_LENGTH = 20;

const AiExtractModal: React.FC<AiExtractModalProps> = ({ isOpen, onClose }) => {
  const [textInput, setTextInput] = useState('');
  const [maxWords, setMaxWords] = useState(10);
  const [extractedWords, setExtractedWords] = useState<AiExtractedWord[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());

  const [extractWords, { isLoading: isExtracting }] = useAiExtractWordsMutation();
  const [importWords, { isLoading: isImporting }] = useImportWordsMutation();

  const { showAlert } = useCuteDialog();
  const { t } = useTranslation();

  const resetState = useCallback(() => {
    setTextInput('');
    setExtractedWords([]);
    setSelectedIndices(new Set());
  }, []);

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleExtract = async () => {
    const trimmed = textInput.trim();
    if (!trimmed) {
      showAlert(
        t('common.error'),
        t('ai_extract.empty_input', 'Please enter or paste an English passage to extract vocabulary!'),
        'alert',
      );
      return;
    }

    if (trimmed.length < MIN_TEXT_LENGTH) {
      showAlert(
        t('common.error'),
        t('ai_extract.min_length_error', {
          min: MIN_TEXT_LENGTH,
          defaultValue: `Please enter at least ${MIN_TEXT_LENGTH} characters to extract vocabulary.`,
        }),
        'alert',
      );
      return;
    }

    try {
      const res = await extractWords({ text: trimmed, maxWords }).unwrap();
      if (res.success && res.words) {
        if (res.words.length === 0) {
          showAlert(
            t('common.info', 'Notice'),
            t('ai_extract.no_words_found', 'No key vocabulary words were found in this passage. Try a longer or richer English text.'),
            'alert',
          );
          return;
        }
        setExtractedWords(res.words);
        setSelectedIndices(new Set(res.words.map((_, index) => index)));
      }
    } catch (error: unknown) {
      showAlert(
        t('common.error'),
        getApiErrorMessage(
          error,
          t('ai_extract.extract_error', 'Could not extract vocabulary from the text. Please try again!'),
        ),
        'error',
      );
    }
  };

  const toggleSelectIndex = (index: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const allSelected = extractedWords.length > 0 && selectedIndices.size === extractedWords.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIndices(new Set());
    } else {
      setSelectedIndices(new Set(extractedWords.map((_, index) => index)));
    }
  };

  const handleImportSelected = async () => {
    const selected = extractedWords.filter((_, index) => selectedIndices.has(index));
    if (selected.length === 0) {
      showAlert(
        t('common.error'),
        t('ai_extract.no_selection', 'Please select at least 1 word to add to your library!'),
        'alert',
      );
      return;
    }

    const payload: ImportedWord[] = selected.map((w) => ({
      word: w.word,
      meaningVi: w.meaningVi,
      type: normalizeWordType(w.type || 'noun'),
      phonetic: w.phonetic || '',
      example: w.example || '',
    }));

    try {
      const res = await importWords(payload).unwrap();
      const count = res.imported ?? 0;
      if (count === 0) {
        showAlert(
          t('common.info', 'Notice'),
          t(
            'ai_extract.all_duplicates',
            'All selected words are already in your library!',
          ),
          'alert',
        );
      } else {
        showAlert(
          t('common.success'),
          t('ai_extract.import_success', {
            count,
            defaultValue: `Successfully added ${count} new words to your personal library!`,
          }),
          'success',
        );
      }
      handleClose();
    } catch (error: unknown) {
      showAlert(
        t('common.error'),
        getApiErrorMessage(
          error,
          t('ai_extract.import_error', 'Could not import words into your library. Please try again!'),
        ),
        'error',
      );
    }
  };

  const selectedCount = selectedIndices.size;
  const maxWordOptions = MAX_WORD_COUNTS.map((count) => ({
    value: String(count),
    label: t('ai_extract.words_option', { count, defaultValue: `${count} words` }),
  }));

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={t('ai_extract.modal_title', '✨ AI Smart Word Extraction')}>
      <div className="ai-extract-modal-content">
        <div className="ai-extract-header-intro">
          <div className="ai-extract-icon-badge">
            <Sparkles size={20} />
          </div>
          <div className="ai-extract-header-text">
            <h4>{t('ai_extract.heading', 'Smart Vocabulary Extraction with AI')}</h4>
            <p>
              {t(
                'ai_extract.description',
                'Paste an English paragraph, article, or essay below. AI will automatically extract key vocabulary with contextual meanings.',
              )}
            </p>
          </div>
        </div>

        {extractedWords.length === 0 ? (
          <>
            <div className="ai-extract-input-group">
              <label>{t('ai_extract.input_label', 'Input Passage (English Text):')}</label>
              <textarea
                className="ai-extract-textarea"
                placeholder={t(
                  'ai_extract.input_placeholder',
                  'Paste an English article, passage, or essay here (e.g. Resilience is the capacity to withstand or recover quickly from difficulties...)',
                )}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                disabled={isExtracting}
              />
              {textInput.trim().length > 0 && textInput.trim().length < MIN_TEXT_LENGTH && (
                <small style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '0.25rem', display: 'block' }}>
                  {textInput.trim().length} / {MIN_TEXT_LENGTH}
                </small>
              )}
            </div>

            <div className="ai-extract-controls-bar">
              <div className="ai-extract-max-words">
                <span>{t('ai_extract.max_words', 'Max words:')}</span>
                <CuteSelect
                  className="ai-extract-cute-select"
                  options={maxWordOptions}
                  value={String(maxWords)}
                  onChange={(val) => setMaxWords(Number(val))}
                />
              </div>

              <Button
                variant="primary"
                onClick={handleExtract}
                isLoading={isExtracting}
                disabled={textInput.trim().length < MIN_TEXT_LENGTH || isExtracting}
              >
                <Sparkles size={16} />
                {t('ai_extract.extract_btn', 'Extract Vocabulary')}
              </Button>
            </div>

            {isExtracting && (
              <div className="ai-extract-loading-container">
                <div className="ai-extract-sparkles-spinner">
                  <Sparkles size={28} />
                </div>
                <p className="ai-extract-loading-text">
                  {t('ai_extract.analyzing', 'AI is analyzing context and extracting vocabulary...')}
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="ai-extract-results-container">
            <div className="ai-extract-results-header">
              <span className="ai-extract-results-title">
                <BookOpen size={18} style={{ color: 'var(--primary)' }} />
                {t('ai_extract.extracted_count', {
                  count: extractedWords.length,
                  defaultValue: `Extracted ${extractedWords.length} key words:`,
                })}
              </span>
              <button type="button" className="ai-extract-select-all-btn" onClick={toggleSelectAll}>
                {allSelected
                  ? t('ai_extract.deselect_all', 'Deselect all')
                  : t('ai_extract.select_all', 'Select all')}
              </button>
            </div>

            <div className="ai-extract-words-list">
              {extractedWords.map((item, idx) => {
                const isSelected = selectedIndices.has(idx);
                return (
                  <label
                    key={`${item.word}-${idx}`}
                    className={`ai-extract-word-item ${isSelected ? 'selected' : ''}`}
                  >
                    <input
                      type="checkbox"
                      className="ai-extract-checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectIndex(idx)}
                    />
                    <div className="ai-extract-word-body">
                      <div className="ai-extract-word-row1">
                        <span className="ai-extract-word-name">{item.word}</span>
                        {item.phonetic && <span className="ai-extract-word-phonetic">{item.phonetic}</span>}
                        {item.type && (
                          <span className="ai-extract-word-type-badge">
                            {getTypeLabel(normalizeWordType(item.type), t)}
                          </span>
                        )}
                      </div>
                      <div className="ai-extract-word-meaning">{item.meaningVi}</div>
                      {item.example && (
                        <div className="ai-extract-word-example">"{item.example}"</div>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="ai-extract-controls-bar" style={{ marginTop: '0.75rem' }}>
              <Button
                variant="secondary"
                onClick={() => {
                  setExtractedWords([]);
                  setSelectedIndices(new Set());
                }}
              >
                {t('ai_extract.try_another', 'Enter another text')}
              </Button>

              <Button
                variant="primary"
                onClick={handleImportSelected}
                isLoading={isImporting}
                disabled={selectedCount === 0 || isImporting}
              >
                <Check size={16} />
                {t('ai_extract.import_selected', {
                  count: selectedCount,
                  defaultValue: `Add ${selectedCount} words to Library`,
                })}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default AiExtractModal;
