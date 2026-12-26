import { normalizeWordType } from './wordTypeUtils';

export interface WordLookupResult {
  found: boolean;
  word: string;
  meaningVi: string;
  type: string;
  phonetic: string;
  audioUrl: string;
  example: string;
  synonyms: string[];
  antonyms: string[];
  definitionEn: string;
}

interface FreeDictDefinition {
  definition?: string;
  example?: string;
  synonyms?: string[];
  antonyms?: string[];
}

interface FreeDictMeaning {
  partOfSpeech?: string;
  definitions?: FreeDictDefinition[];
  synonyms?: string[];
  antonyms?: string[];
}

interface FreeDictEntry {
  word?: string;
  phonetic?: string;
  phonetics?: Array<{ text?: string; audio?: string }>;
  meanings?: FreeDictMeaning[];
}

function uniqueCleaned(values: string[], limit: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const cleaned = raw.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= limit) break;
  }
  return out;
}

export async function translateEnToViFree(text: string): Promise<string> {
  const clean = text.trim();
  if (!clean || clean.length > 200) return '';
  try {
    const response = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|vi`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!response.ok) return '';
    const data = (await response.json()) as {
      responseStatus?: number;
      responseData?: { translatedText?: string };
    };
    if (data.responseStatus !== 200) return '';
    const translated = (data.responseData?.translatedText || '').trim();
    if (!translated || translated.toLowerCase() === clean.toLowerCase()) return '';
    if (/MYMEMORY WARNING/i.test(translated)) return '';
    return translated;
  } catch {
    return '';
  }
}

export async function lookupWordMetadata(word: string): Promise<WordLookupResult> {
  const cleanWord = word.trim();
  const empty: WordLookupResult = {
    found: false,
    word: cleanWord,
    meaningVi: '',
    type: '',
    phonetic: '',
    audioUrl: '',
    example: '',
    synonyms: [],
    antonyms: [],
    definitionEn: '',
  };

  if (!cleanWord) return empty;

  const isSingleOrPair = cleanWord.split(/\s+/).length <= 2;

  const dictPromise: Promise<FreeDictEntry | null> = isSingleOrPair
    ? fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleanWord.toLowerCase())}`,
        { signal: AbortSignal.timeout(5000) },
      )
        .then(async (response) => {
          if (!response.ok) return null;
          const entries = (await response.json()) as FreeDictEntry[];
          return entries?.[0] ?? null;
        })
        .catch(() => null)
    : Promise.resolve(null);

  const [entry, meaningVi] = await Promise.all([
    dictPromise,
    translateEnToViFree(cleanWord),
  ]);

  if (!entry) {
    return {
      ...empty,
      found: Boolean(meaningVi),
      meaningVi,
    };
  }

  const phonetic =
    entry.phonetic?.trim() ||
    entry.phonetics?.find((p) => p.text?.trim())?.text?.trim() ||
    '';
  const audioUrl =
    entry.phonetics?.find((p) => p.audio && p.audio.startsWith('http'))?.audio?.trim() ||
    '';

  const meanings = entry.meanings || [];
  const firstMeaning = meanings[0];
  const type = firstMeaning?.partOfSpeech
    ? normalizeWordType(firstMeaning.partOfSpeech)
    : '';
  const definitionEn = firstMeaning?.definitions?.[0]?.definition?.trim() || '';

  let example = '';
  const rawSynonyms: string[] = [];
  const rawAntonyms: string[] = [];

  for (const m of meanings) {
    if (Array.isArray(m.synonyms)) rawSynonyms.push(...m.synonyms);
    if (Array.isArray(m.antonyms)) rawAntonyms.push(...m.antonyms);
    for (const def of m.definitions || []) {
      if (!example && def.example?.trim()) {
        example = def.example.trim();
      }
      if (Array.isArray(def.synonyms)) rawSynonyms.push(...def.synonyms);
      if (Array.isArray(def.antonyms)) rawAntonyms.push(...def.antonyms);
    }
  }

  const synonyms = uniqueCleaned(rawSynonyms, 5);
  const antonyms = uniqueCleaned(rawAntonyms, 5);

  const found = Boolean(
    meaningVi || phonetic || audioUrl || example || synonyms.length || antonyms.length,
  );

  return {
    found,
    word: cleanWord,
    meaningVi,
    type,
    phonetic,
    audioUrl,
    example,
    synonyms,
    antonyms,
    definitionEn,
  };
}
