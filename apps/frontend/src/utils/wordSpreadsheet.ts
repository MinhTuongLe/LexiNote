import type { ImportedWord, Word } from '../types';
import { normalizeWordType } from './wordTypeUtils';
import type { Row } from 'write-excel-file/browser';

export type TermSeparatorOption = 'auto' | 'tab' | 'comma' | 'semicolon' | 'dash';
export type CardSeparatorOption = 'newline' | 'blank_line' | 'semicolon';

export interface PasteParseOptions {
  termSeparator?: TermSeparatorOption;
  cardSeparator?: CardSeparatorOption;
  swapOrder?: boolean;
}

const WORD_HEADER_KEYS = ['word', 'text', 'english', 'term', 'front'];
const MEANING_HEADER_KEYS = ['meaningvi', 'meaning', 'vietnamese', 'nghia', 'definitionvi', 'definition', 'back'];
const EXAMPLE_HEADER_KEYS = ['example', 'sentence', 'vidu', 'context'];
const PHONETIC_HEADER_KEYS = ['phonetic', 'pronunciation', 'ipa'];
const AUDIO_HEADER_KEYS = ['audiourl', 'audio'];
const TYPE_HEADER_KEYS = ['type', 'loaitu', 'category', 'pos', 'partofspeech'];

const normalizeHeaderKey = (key: string): string =>
  key.toLowerCase().replace(/[^a-z]/g, '');

const stripBasicHtml = (value: string): string => {
  if (!value.includes('<') && !value.includes('&')) return value.trim();
  return value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?(?:div|p|li)[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
};

const toCellString = (value: unknown): string => {
  if (value === undefined || value === null) return '';
  if (value instanceof Date) return value.toISOString();
  return stripBasicHtml(String(value));
};

export const normalizeImportedRows = (jsonData: Record<string, unknown>[]): ImportedWord[] => {
  return jsonData
    .map((item) => {
      const entry: ImportedWord = { word: '', meaningVi: '', type: 'other' };
      const getVal = (keys: string[]) => {
        const foundKey = Object.keys(item).find((k) => keys.includes(normalizeHeaderKey(k)));
        return foundKey ? toCellString(item[foundKey]) : '';
      };

      entry.word = getVal(WORD_HEADER_KEYS);
      entry.meaningVi = getVal(MEANING_HEADER_KEYS);
      entry.example = getVal(EXAMPLE_HEADER_KEYS);
      entry.phonetic = getVal(PHONETIC_HEADER_KEYS);
      entry.audioUrl = getVal(AUDIO_HEADER_KEYS);
      const rawType = getVal(TYPE_HEADER_KEYS).toLowerCase();
      const firstType = rawType.split(/[/,]/)[0].trim();
      const normalized = normalizeWordType(firstType);
      entry.type = firstType && normalized === 'other' && firstType !== 'other' ? firstType : normalized;
      return entry;
    })
    .filter((entry) => entry.word && entry.meaningVi);
};

export const parseRowsMatrix = (rows: unknown[][]): ImportedWord[] => {
  const nonEmptyRows = rows.filter((row) =>
    Array.isArray(row) && row.some((cell) => toCellString(cell) !== ''),
  );
  if (nonEmptyRows.length === 0) return [];

  const firstRowStrings = nonEmptyRows[0].map((cell) => toCellString(cell));
  const isHeaderRow = firstRowStrings.some((header) =>
    WORD_HEADER_KEYS.includes(normalizeHeaderKey(header)),
  );
  const headers = isHeaderRow
    ? firstRowStrings.map((h, idx) => h || `col_${idx}`)
    : ['word', 'meaningvi', 'type', 'example', 'phonetic', 'audiourl'];
  const dataRows = isHeaderRow ? nonEmptyRows.slice(1) : nonEmptyRows;

  const jsonData = dataRows.map((row) => {
    const record: Record<string, unknown> = {};
    headers.forEach((header, index) => {
      record[header] = row[index] ?? '';
    });
    return record;
  });

  return normalizeImportedRows(jsonData);
};

export const parseDelimitedLine = (line: string, separator: string): string[] => {
  if (separator.length > 1) {
    return line.split(separator).map((part) => part.trim());
  }

  const values: string[] = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"' && line[index + 1] === '"' && quoted) {
      current += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === separator && !quoted) {
      values.push(current.trim());
      current = '';
    } else {
      current += character;
    }
  }
  values.push(current.trim());
  return values;
};

const resolveSeparator = (
  text: string,
  termSeparator: TermSeparatorOption,
  ankiHeaderSeparator?: string,
): string => {
  if (termSeparator === 'tab') return '\t';
  if (termSeparator === 'comma') return ',';
  if (termSeparator === 'semicolon') return ';';
  if (termSeparator === 'dash') return ' - ';

  if (ankiHeaderSeparator) return ankiHeaderSeparator;
  if (text.includes('\t')) return '\t';
  if (text.includes(' - ')) return ' - ';
  if (text.includes(';')) return ';';
  return ',';
};

const parseAnkiSeparatorDirective = (line: string): string | undefined => {
  const match = line.match(/^#separator\s*:\s*(.+)$/i);
  if (!match) return undefined;
  const directive = match[1].trim().toLowerCase();
  if (directive === 'tab') return '\t';
  if (directive === 'comma') return ',';
  if (directive === 'semicolon') return ';';
  if (directive === 'pipe') return '|';
  return undefined;
};

export const parsePastedWords = (
  text: string,
  options: PasteParseOptions = {},
): ImportedWord[] => {
  const {
    termSeparator = 'auto',
    cardSeparator = 'newline',
    swapOrder = false,
  } = options;

  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return [];

  // Strip Anki export metadata comment headers (#separator:tab, #html:true, etc.)
  let ankiSeparator: string | undefined;
  const rawLines = trimmed.split(/\r?\n/);
  const contentLines: string[] = [];
  let inHeaderBlock = true;
  for (const line of rawLines) {
    const lineTrimmed = line.trim();
    if (inHeaderBlock && lineTrimmed.startsWith('#')) {
      const detected = parseAnkiSeparatorDirective(lineTrimmed);
      if (detected) ankiSeparator = detected;
      continue;
    }
    inHeaderBlock = false;
    contentLines.push(line);
  }

  const cleanedText = contentLines.join('\n').trim();
  if (!cleanedText) return [];

  let cards: string[];
  if (cardSeparator === 'blank_line') {
    cards = cleanedText
      .split(/\r?\n\s*\r?\n+/)
      .map((block) => block.replace(/\r?\n/g, ' ').trim())
      .filter(Boolean);
  } else if (cardSeparator === 'semicolon') {
    cards = cleanedText
      .split(';')
      .map((item) => item.trim())
      .filter(Boolean);
  } else {
    cards = cleanedText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }

  if (cards.length === 0) return [];

  const effectiveTermSep =
    cardSeparator === 'semicolon' && termSeparator === 'semicolon'
      ? '\t'
      : resolveSeparator(cleanedText, termSeparator, ankiSeparator);

  const firstLineCols = parseDelimitedLine(cards[0], effectiveTermSep).map((h) =>
    h.trim().toLowerCase(),
  );
  const isHeaderRow = firstLineCols.some((header) =>
    WORD_HEADER_KEYS.includes(normalizeHeaderKey(header)),
  );
  const defaultHeaders = swapOrder
    ? ['meaningvi', 'word', 'type', 'example']
    : ['word', 'meaningvi', 'type', 'example'];
  const headers = isHeaderRow ? firstLineCols : defaultHeaders;
  const dataCards = isHeaderRow ? cards.slice(1) : cards;

  const jsonData = dataCards.map((card) => {
    const values = parseDelimitedLine(card, effectiveTermSep);
    const entry: Record<string, unknown> = {};
    headers.forEach((header, index) => {
      entry[header] = values[index] ?? '';
    });
    if (isHeaderRow && swapOrder) {
      const wordKey = headers.find((h) => WORD_HEADER_KEYS.includes(normalizeHeaderKey(h)));
      const meaningKey = headers.find((h) => MEANING_HEADER_KEYS.includes(normalizeHeaderKey(h)));
      if (wordKey && meaningKey) {
        const prevWord = entry[wordKey];
        entry[wordKey] = entry[meaningKey];
        entry[meaningKey] = prevWord;
      }
    }
    return entry;
  });

  return normalizeImportedRows(jsonData);
};

export const parseXlsxBuffer = async (buffer: ArrayBuffer): Promise<ImportedWord[]> => {
  const { readSheet } = await import('read-excel-file/universal-single-thread');
  const rows = await readSheet(buffer);
  return parseRowsMatrix(rows);
};

export const buildLibraryExportRows = (words: Word[]): Row[] => {
  const headerRow: Row = [
    { value: 'Word', fontWeight: 'bold' },
    { value: 'Meaning', fontWeight: 'bold' },
    { value: 'Type', fontWeight: 'bold' },
    { value: 'Phonetic', fontWeight: 'bold' },
    { value: 'AudioUrl', fontWeight: 'bold' },
    { value: 'Synonyms', fontWeight: 'bold' },
    { value: 'Antonyms', fontWeight: 'bold' },
    { value: 'Example', fontWeight: 'bold' },
  ];

  const dataRows: Row[] = words.map((w) => {
    const synonyms =
      w.relations
        ?.filter((r) => r.type === 'synonym')
        .map((r) => r.value)
        .join(', ') || '';
    const antonyms =
      w.relations
        ?.filter((r) => r.type === 'antonym')
        .map((r) => r.value)
        .join(', ') || '';

    return [
      { value: w.word, type: String },
      { value: w.meaningVi, type: String },
      { value: w.type, type: String },
      { value: w.phonetic || '', type: String },
      { value: w.audioUrl || '', type: String },
      { value: synonyms, type: String },
      { value: antonyms, type: String },
      { value: w.example || '', type: String },
    ];
  });

  return [headerRow, ...dataRows];
};

export const exportWordsToXlsx = async (words: Word[], fileName: string): Promise<void> => {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const rows = buildLibraryExportRows(words);
  await writeXlsxFile(rows, {
    sheet: 'MyWords',
    columns: [
      { width: 20 },
      { width: 28 },
      { width: 14 },
      { width: 18 },
      { width: 32 },
      { width: 22 },
      { width: 22 },
      { width: 42 },
    ],
  }).toFile(fileName);
};
