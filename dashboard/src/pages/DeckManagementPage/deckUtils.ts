export interface DeckWordInput {
  word: string;
  meaningVi: string;
  type: string;
  phonetic?: string;
  example?: string;
  audioUrl?: string;
}

export interface DeckParseAnalysis {
  valid: DeckWordInput[];
  invalidLines: { line: number; content: string }[];
}

export const analyzeDeckWords = (raw: string): DeckParseAnalysis => {
  const valid: DeckWordInput[] = [];
  const invalidLines: { line: number; content: string }[] = [];

  raw.split(/\r?\n/).forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;
    const parts = trimmed.split('|').map((value) => value.trim());
    if (parts.length < 2 || !parts[0] || !parts[1]) {
      invalidLines.push({ line: index + 1, content: trimmed });
      return;
    }

    const [word, meaningVi, type, phonetic, example, audioUrl] = parts;
    const entry: DeckWordInput = {
      word,
      meaningVi,
      type: type || 'noun',
    };
    if (phonetic) entry.phonetic = phonetic;
    if (example) entry.example = example;
    if (audioUrl) entry.audioUrl = audioUrl;
    valid.push(entry);
  });

  return { valid, invalidLines };
};

export const parseDeckWords = (raw: string): DeckWordInput[] =>
  analyzeDeckWords(raw).valid;

export const formatDeckWords = (words: DeckWordInput[] = []): string =>
  words
    .map((w) => {
      const cols = [w.word, w.meaningVi, w.type || 'noun'];
      if (w.phonetic || w.example || w.audioUrl) {
        cols.push(w.phonetic || '');
      }
      if (w.example || w.audioUrl) {
        cols.push(w.example || '');
      }
      if (w.audioUrl) {
        cols.push(w.audioUrl);
      }
      return cols.join(' | ');
    })
    .join('\n');
