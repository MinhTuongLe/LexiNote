import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from './Button';
import { Upload, AlertCircle, FileText, ClipboardPaste, Layers, ArrowLeftRight } from 'lucide-react';
import type { ImportedWord } from '../types';
import {
  parsePastedWords,
  parseXlsxBuffer,
  type CardSeparatorOption,
  type TermSeparatorOption,
} from '../utils/wordSpreadsheet';
import { useDebounce } from '../hooks/useDebounce';
import './WordImport.css';

interface WordImportProps {
  onImport: (words: ImportedWord[]) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

type ImportTab = 'upload' | 'paste' | 'quizlet';

const QUIZLET_SAMPLE = `resilience\tsự kiên cường\tnoun\tShe showed remarkable resilience.
ubiquitous\tphổ biến khắp nơi\tadj\tSmartphones have become ubiquitous.
mitigate\tgiảm nhẹ, làm dịu\tverb\tWe must mitigate these risks.`;

const WordImport: React.FC<WordImportProps> = ({ onImport, onCancel, isLoading }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<ImportTab>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [quizletText, setQuizletText] = useState('');
  const [termSeparator, setTermSeparator] = useState<TermSeparatorOption>('tab');
  const [cardSeparator, setCardSeparator] = useState<CardSeparatorOption>('newline');
  const [swapOrder, setSwapOrder] = useState(false);
  const [filePreview, setFilePreview] = useState<ImportedWord[]>([]);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const debouncedPasteText = useDebounce(pasteText, 200);
  const debouncedQuizletText = useDebounce(quizletText, 200);

  const processFile = (selectedFile: File) => {
    const lowerName = selectedFile.name.toLowerCase();
    const isExcel = lowerName.endsWith('.xlsx');
    const isLegacyXls = lowerName.endsWith('.xls');
    const isDelimitedText =
      lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt');

    if (isLegacyXls) {
      setFile(null);
      setFilePreview([]);
      setError(
        t(
          'words.legacy_xls_unsupported',
          'Legacy .xls files are not supported. Please save as .xlsx or .csv and try again.',
        ),
      );
      return;
    }

    if (isExcel || isDelimitedText) {
      setFile(selectedFile);
      setError('');
      parseFile(selectedFile, isExcel);
    } else {
      setError(t('words.invalid_file_type', 'Please select a valid CSV, TSV, TXT, or Excel (.xlsx) file!'));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) processFile(selectedFile);
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const selectedFile = e.dataTransfer.files?.[0];
    if (selectedFile) processFile(selectedFile);
  };

  const parseFile = (selectedFile: File, isExcel: boolean) => {
    const reader = new FileReader();
    reader.onerror = () => setError(t('words.file_read_error', 'Could not read this file. Please try another CSV or Excel file.'));
    reader.onload = async (e) => {
      try {
        const data = e.target?.result;
        let parsed: ImportedWord[] = [];
        if (isExcel && data instanceof ArrayBuffer) {
          parsed = await parseXlsxBuffer(data);
        } else if (!isExcel && typeof data === 'string') {
          parsed = parsePastedWords(data);
        }
        setFilePreview(parsed);
        if (parsed.length === 0) {
          setError(t('words.no_valid_rows', 'No valid vocabulary rows found. Make sure your file includes Word and Meaning columns.'));
        } else {
          setError('');
        }
      } catch {
        setError(t('words.file_parse_error', 'This file could not be parsed. Check its format and try again.'));
      }
    };

    if (isExcel) {
      reader.readAsArrayBuffer(selectedFile);
    } else {
      reader.readAsText(selectedFile);
    }
  };

  const switchTab = (nextTab: ImportTab) => {
    setActiveTab(nextTab);
    setFile(null);
    setFilePreview([]);
    setError('');
  };

  const preview = useMemo(() => {
    if (activeTab === 'paste') {
      return parsePastedWords(debouncedPasteText);
    }
    if (activeTab === 'quizlet') {
      return parsePastedWords(debouncedQuizletText, {
        termSeparator,
        cardSeparator,
        swapOrder,
      });
    }
    return filePreview;
  }, [activeTab, filePreview, debouncedPasteText, debouncedQuizletText, termSeparator, cardSeparator, swapOrder]);

  return (
    <div className="word-import">
      <div className="import-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'upload'}
          className={`import-tab ${activeTab === 'upload' ? 'active' : ''}`}
          onClick={() => switchTab('upload')}
        >
          <Upload size={18} /> {t('words.tab_upload')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'paste'}
          className={`import-tab ${activeTab === 'paste' ? 'active' : ''}`}
          onClick={() => switchTab('paste')}
        >
          <ClipboardPaste size={18} /> {t('words.tab_paste')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'quizlet'}
          className={`import-tab ${activeTab === 'quizlet' ? 'active' : ''}`}
          onClick={() => switchTab('quizlet')}
        >
          <Layers size={18} /> {t('words.tab_quizlet_anki', 'Quizlet / Anki')}
        </button>
      </div>

      {activeTab === 'upload' && (
        <div
          className="upload-zone"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input
            type="file"
            accept=".csv, .tsv, .txt, .xlsx"
            id="word-upload"
            onChange={handleFileChange}
            hidden
          />
          <label htmlFor="word-upload" className={`upload-label ${isDragging ? 'dragging' : ''}`}>
            {file ? <FileText size={40} className="file-icon" /> : <Upload size={32} />}
            <span>{file ? file.name : t('words.upload_click_drag')}</span>
            <p>{t('words.format_hint', 'Format: word, meaning_vi, type, example')}</p>
          </label>
        </div>
      )}

      {activeTab === 'paste' && (
        <div className="paste-zone">
          <textarea
            placeholder={t('words.paste_placeholder')}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            className="paste-textarea"
          />
        </div>
      )}

      {activeTab === 'quizlet' && (
        <div className="paste-zone quizlet-zone">
          <div className="quizlet-hint">
            <span>{t('words.quizlet_anki_hint', 'Copy exported text from Quizlet (Export → Copy text) or Anki (.txt/.tsv) and paste below.')}</span>
            <button
              type="button"
              className="quizlet-sample-btn"
              onClick={() => setQuizletText(QUIZLET_SAMPLE)}
            >
              {t('words.insert_sample', 'Insert sample')}
            </button>
          </div>

          <div className="quizlet-controls">
            <label className="quizlet-control">
              <span>{t('words.term_separator_label', 'Between term & meaning')}</span>
              <select
                aria-label={t('words.term_separator_label', 'Between term & meaning')}
                value={termSeparator}
                onChange={(e) => setTermSeparator(e.target.value as TermSeparatorOption)}
              >
                <option value="tab">{t('words.sep_tab', 'Tab (Quizlet / Anki default)')}</option>
                <option value="auto">{t('words.sep_auto', 'Auto detect')}</option>
                <option value="dash">{t('words.sep_dash', 'Dash ( - )')}</option>
                <option value="comma">{t('words.sep_comma', 'Comma (,)')}</option>
                <option value="semicolon">{t('words.sep_semicolon', 'Semicolon (;)')}</option>
              </select>
            </label>

            <label className="quizlet-control">
              <span>{t('words.card_separator_label', 'Between cards')}</span>
              <select
                aria-label={t('words.card_separator_label', 'Between cards')}
                value={cardSeparator}
                onChange={(e) => setCardSeparator(e.target.value as CardSeparatorOption)}
              >
                <option value="newline">{t('words.card_sep_newline', 'New line')}</option>
                <option value="blank_line">{t('words.card_sep_blank_line', 'Blank line')}</option>
                <option value="semicolon">{t('words.card_sep_semicolon', 'Semicolon (;)')}</option>
              </select>
            </label>

            <label className="quizlet-swap-toggle">
              <input
                type="checkbox"
                checked={swapOrder}
                onChange={(e) => setSwapOrder(e.target.checked)}
              />
              <ArrowLeftRight size={14} />
              <span>{t('words.swap_order_label', 'Swap order (Meaning → Word)')}</span>
            </label>
          </div>

          <textarea
            aria-label={t('words.tab_quizlet_anki', 'Quizlet / Anki')}
            placeholder={t('words.quizlet_placeholder', 'Paste Quizlet or Anki TSV text here...\n\nExample:\nresilience\tsự kiên cường\nmitigate\tgiảm nhẹ')}
            value={quizletText}
            onChange={(e) => setQuizletText(e.target.value)}
            className="paste-textarea"
          />
        </div>
      )}

      {error && <div className="error-msg"><AlertCircle size={16} /> {error}</div>}

      {preview.length > 0 && (
        <div className="preview-section">
          <h4>{t('words.preview_count', { count: preview.length })}</h4>
          <div className="preview-list">
            {preview.slice(0, 5).map((p, i) => (
              <div key={i} className="preview-item">
                <strong>{p.word}</strong>: {p.meaningVi}
                {p.type && <span className="preview-type">({p.type})</span>}
              </div>
            ))}
            {preview.length > 5 && <div className="more">{t('words.more_words', { count: preview.length - 5 })}</div>}
          </div>
        </div>
      )}

      <div className="form-actions">
        <Button variant="outline" onClick={onCancel}>{t('common.cancel')}</Button>
        <Button
          variant="primary"
          onClick={() => onImport(preview)}
          disabled={preview.length === 0 || isLoading}
        >
          {isLoading ? t('common.loading') : t('words.import_all')}
        </Button>
      </div>
    </div>
  );
};

export default WordImport;
