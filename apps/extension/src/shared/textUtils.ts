import { WORD_TYPES } from './constants';

const ALLOWED_TYPES = new Set<string>(WORD_TYPES);

export function classifySelection(rawText: string): 'word' | 'passage' | 'invalid' {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  if (cleaned.length < 2) return 'invalid';
  if (!/[A-Za-z]/.test(cleaned)) return 'invalid';

  const words = cleaned.split(' ').filter(Boolean);
  if (words.length <= 4 && cleaned.length <= 55 && !/[.!?]$/.test(cleaned)) {
    return 'word';
  }
  if (cleaned.length >= 20) {
    return 'passage';
  }
  return 'word';
}

export function extractContextSentence(fullText: string, selectedText: string): string {
  const normalizedFull = fullText.replace(/\s+/g, ' ').trim();
  const target = selectedText.replace(/\s+/g, ' ').trim();
  if (!normalizedFull || !target) return '';

  const sentences = normalizedFull
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const lowerTarget = target.toLowerCase();
  const match = sentences.find((sentence) =>
    sentence.toLowerCase().includes(lowerTarget),
  );

  const chosen = match || normalizedFull;
  return chosen.length > 260 ? `${chosen.slice(0, 257).trimEnd()}...` : chosen;
}

export function normalizeWordType(raw?: string): string {
  if (!raw) return 'other';
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

  const aliases: Record<string, string> = {
    adjective: 'adj',
    adverb: 'adv',
    verb_phrase: 'verb_phrase',
    noun_phrase: 'noun_phrase',
    phrasal_verb: 'phrasal_verb',
  };

  const mapped = aliases[normalized] || normalized;
  return ALLOWED_TYPES.has(mapped) ? mapped : 'other';
}
