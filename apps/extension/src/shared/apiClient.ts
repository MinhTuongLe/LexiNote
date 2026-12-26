import { normalizeWordType } from './textUtils';
import type {
  AiExtractResult,
  AiLookupResult,
  AiModel,
  AiProvider,
  CreateWordPayload,
  DueReviewItem,
  ExtensionAuthState,
  GeminiModel,
  LookupResult,
  SavedWordGloss,
} from './types';

export class ApiHttpError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiHttpError';
  }
}

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function buildUrl(apiBaseUrl: string, path: string): string {
  return `${apiBaseUrl.replace(/\/+$/, '')}${path}`;
}

export async function loginRequest(
  apiBaseUrl: string,
  email: string,
  password: string,
): Promise<ExtensionAuthState> {
  const response = await fetch(buildUrl(apiBaseUrl, '/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  const data = await parseJsonSafe<ExtensionAuthState & { message?: string }>(response);
  if (!response.ok || !data?.token || !data?.user) {
    throw new ApiHttpError(
      data?.message || `Login failed (HTTP ${response.status})`,
      response.status,
    );
  }
  return {
    token: data.token,
    refreshToken: data.refreshToken,
    user: data.user,
  };
}

export async function refreshAuthTokens(
  apiBaseUrl: string,
  refreshToken: string,
): Promise<ExtensionAuthState> {
  const response = await fetch(buildUrl(apiBaseUrl, '/auth/refresh'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });

  const data = await parseJsonSafe<ExtensionAuthState & { message?: string }>(response);
  if (!response.ok || !data?.token || !data?.user) {
    throw new ApiHttpError(
      data?.message || 'Session expired',
      response.status,
    );
  }
  return {
    token: data.token,
    refreshToken: data.refreshToken,
    user: data.user,
  };
}

export async function authedRequest<T>(
  apiBaseUrl: string,
  auth: ExtensionAuthState,
  path: string,
  init: RequestInit,
  onTokensRefreshed?: (nextAuth: ExtensionAuthState) => Promise<void>,
): Promise<T> {
  const execute = async (token: string): Promise<Response> => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(buildUrl(apiBaseUrl, path), {
      ...init,
      headers,
    });
  };

  let response = await execute(auth.token);

  if (response.status === 401 && auth.refreshToken) {
    const refreshed = await refreshAuthTokens(apiBaseUrl, auth.refreshToken);
    if (onTokensRefreshed) {
      await onTokensRefreshed(refreshed);
    }
    response = await execute(refreshed.token);
  }

  const data = await parseJsonSafe<T & { message?: string }>(response);
  if (!response.ok) {
    throw new ApiHttpError(
      data?.message || `Request failed (HTTP ${response.status})`,
      response.status,
    );
  }
  return (data ?? {}) as T;
}

export async function createWordRequest(
  apiBaseUrl: string,
  auth: ExtensionAuthState,
  payload: CreateWordPayload,
  onTokensRefreshed?: (nextAuth: ExtensionAuthState) => Promise<void>,
): Promise<{ id: number; word: string }> {
  return authedRequest(
    apiBaseUrl,
    auth,
    '/words',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    onTokensRefreshed,
  );
}

export async function importWordsRequest(
  apiBaseUrl: string,
  auth: ExtensionAuthState,
  words: CreateWordPayload[],
  onTokensRefreshed?: (nextAuth: ExtensionAuthState) => Promise<void>,
): Promise<{ imported: number }> {
  return authedRequest(
    apiBaseUrl,
    auth,
    '/words/import',
    {
      method: 'POST',
      body: JSON.stringify({ words }),
    },
    onTokensRefreshed,
  );
}

export async function aiExtractRequest(
  apiBaseUrl: string,
  auth: ExtensionAuthState,
  params: {
    text: string;
    maxWords?: number;
    aiProvider?: AiProvider;
    aiApiKey?: string;
    aiModel?: AiModel;
    geminiApiKey?: string;
    geminiModel?: GeminiModel;
  },
  onTokensRefreshed?: (nextAuth: ExtensionAuthState) => Promise<void>,
): Promise<AiExtractResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const resolvedProvider: AiProvider = params.aiProvider || 'gemini';
  const trimmedKey = (params.aiApiKey ?? params.geminiApiKey)?.trim();
  const resolvedModel = params.aiModel ?? params.geminiModel;

  if (trimmedKey) {
    headers['X-AI-Api-Key'] = trimmedKey;
  }

  return authedRequest(
    apiBaseUrl,
    auth,
    '/words/ai-extract',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        text: params.text,
        maxWords: params.maxWords ?? 8,
        provider: resolvedProvider,
        ...(resolvedModel ? { model: resolvedModel } : {}),
      }),
    },
    onTokensRefreshed,
  );
}

export async function aiLookupRequest(
  apiBaseUrl: string,
  auth: ExtensionAuthState,
  params: {
    word: string;
    contextSentence?: string;
    aiProvider?: AiProvider;
    aiApiKey?: string;
    aiModel?: AiModel;
  },
  onTokensRefreshed?: (nextAuth: ExtensionAuthState) => Promise<void>,
): Promise<AiLookupResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const resolvedProvider: AiProvider = params.aiProvider || 'gemini';
  const trimmedKey = params.aiApiKey?.trim();
  if (trimmedKey) {
    headers['X-AI-Api-Key'] = trimmedKey;
  }

  return authedRequest(
    apiBaseUrl,
    auth,
    '/words/ai-lookup',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        word: params.word,
        ...(params.contextSentence ? { contextSentence: params.contextSentence } : {}),
        provider: resolvedProvider,
        ...(params.aiModel ? { model: params.aiModel } : {}),
      }),
    },
    onTokensRefreshed,
  );
}

export async function getDueReviewsRequest(
  apiBaseUrl: string,
  auth: ExtensionAuthState,
  onTokensRefreshed?: (nextAuth: ExtensionAuthState) => Promise<void>,
): Promise<DueReviewItem[]> {
  return authedRequest(
    apiBaseUrl,
    auth,
    '/reviews/due',
    { method: 'GET' },
    onTokensRefreshed,
  );
}

interface PaginatedWordsResponse {
  data?: Array<{
    id?: number;
    word?: string;
    meaningVi?: string;
    phonetic?: string;
    type?: string;
    example?: string;
  }>;
  meta?: {
    totalPages?: number;
  };
}

export async function getWordsForHighlightRequest(
  apiBaseUrl: string,
  auth: ExtensionAuthState,
  onTokensRefreshed?: (nextAuth: ExtensionAuthState) => Promise<void>,
  maxPages = 3,
): Promise<SavedWordGloss[]> {
  const collected: SavedWordGloss[] = [];
  let currentAuth = auth;
  let totalPages = maxPages;

  for (let page = 1; page <= totalPages; page += 1) {
    const res = await authedRequest<PaginatedWordsResponse>(
      apiBaseUrl,
      currentAuth,
      `/words?page=${page}&limit=200`,
      { method: 'GET' },
      async (refreshed) => {
        currentAuth = refreshed;
        if (onTokensRefreshed) await onTokensRefreshed(refreshed);
      },
    );
    const items = Array.isArray(res?.data) ? res.data : [];
    for (const item of items) {
      if (!item.word || !item.meaningVi) continue;
      collected.push({
        id: item.id,
        word: item.word,
        meaningVi: item.meaningVi,
        phonetic: item.phonetic,
        type: item.type,
        example: item.example,
      });
    }
    totalPages = Math.min(res?.meta?.totalPages || 1, maxPages);
  }

  return collected;
}

export async function submitReviewRequest(
  apiBaseUrl: string,
  auth: ExtensionAuthState,
  reviewId: number,
  quality: number,
  onTokensRefreshed?: (nextAuth: ExtensionAuthState) => Promise<void>,
): Promise<unknown> {
  return authedRequest(
    apiBaseUrl,
    auth,
    '/reviews/update',
    {
      method: 'POST',
      body: JSON.stringify({ reviewId, quality }),
    },
    onTokensRefreshed,
  );
}

interface FreeDictEntry {
  word?: string;
  phonetic?: string;
  phonetics?: Array<{ text?: string; audio?: string }>;
  meanings?: Array<{
    partOfSpeech?: string;
    definitions?: Array<{ definition?: string }>;
  }>;
}

export async function translateEnToVi(text: string): Promise<string> {
  const clean = text.trim();
  if (!clean || clean.length > 200) return '';
  try {
    const response = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|vi`,
      { signal: AbortSignal.timeout(4500) },
    );
    if (!response.ok) return '';
    const data = (await response.json()) as {
      responseStatus?: number;
      responseData?: { translatedText?: string };
    };
    if (data.responseStatus !== 200) return '';
    const translated = (data.responseData?.translatedText || '').trim();
    if (!translated || translated.toLowerCase() === clean.toLowerCase()) return '';
    // Ignore MyMemory quota warning strings if ever returned
    if (/MYMEMORY WARNING/i.test(translated)) return '';
    return translated;
  } catch {
    return '';
  }
}

export async function lookupFreeDictionary(word: string): Promise<LookupResult> {
  const cleanWord = word.trim();
  const fallback: LookupResult = {
    word: cleanWord,
    phonetic: '',
    type: 'other',
    audioUrl: '',
    definitionEn: '',
    meaningViSuggestion: '',
  };

  if (!cleanWord) {
    return fallback;
  }

  const dictPromise =
    cleanWord.split(/\s+/).length <= 2
      ? fetch(
          `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleanWord.toLowerCase())}`,
          { signal: AbortSignal.timeout(4500) },
        )
          .then(async (response) => {
            if (!response.ok) return null;
            const entries = (await response.json()) as FreeDictEntry[];
            return entries?.[0] ?? null;
          })
          .catch(() => null)
      : Promise.resolve(null);

  const [first, meaningViSuggestion] = await Promise.all([
    dictPromise,
    translateEnToVi(cleanWord),
  ]);

  if (!first) {
    return { ...fallback, meaningViSuggestion };
  }

  const phonetic =
    first.phonetic ||
    first.phonetics?.find((p) => p.text)?.text ||
    '';
  const audioUrl =
    first.phonetics?.find((p) => p.audio && p.audio.startsWith('http'))?.audio ||
    '';
  const firstMeaning = first.meanings?.[0];
  const type = normalizeWordType(firstMeaning?.partOfSpeech);
  const definitionEn = firstMeaning?.definitions?.[0]?.definition || '';

  return {
    word: cleanWord,
    phonetic,
    type,
    audioUrl,
    definitionEn,
    meaningViSuggestion,
  };
}
