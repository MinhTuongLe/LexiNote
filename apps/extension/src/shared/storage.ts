import { DEFAULT_SETTINGS, MAX_CACHED_SAVED_WORDS, STORAGE_KEYS } from './constants';
import type {
  ExtensionAuthState,
  ExtensionSettings,
  ExtensionStateSnapshot,
  PendingWordItem,
  SavedWordGloss,
} from './types';

export async function getStoredAuth(): Promise<ExtensionAuthState | null> {
  const data = await chrome.storage.local.get(STORAGE_KEYS.AUTH);
  const raw = data[STORAGE_KEYS.AUTH];
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<ExtensionAuthState>;
  if (!candidate.token || !candidate.user) return null;
  return candidate as ExtensionAuthState;
}

export async function setStoredAuth(auth: ExtensionAuthState | null): Promise<void> {
  if (!auth) {
    await chrome.storage.local.remove(STORAGE_KEYS.AUTH);
    return;
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.AUTH]: auth });
}

export async function getStoredSettings(): Promise<ExtensionSettings> {
  const data = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
  const raw = data[STORAGE_KEYS.SETTINGS];
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }
  const partial = raw as Partial<ExtensionSettings>;
  const merged: ExtensionSettings = {
    ...DEFAULT_SETTINGS,
    ...partial,
  };
  // Migrate legacy Gemini-only settings seamlessly
  if (!partial.aiApiKey && partial.geminiApiKey) {
    merged.aiApiKey = partial.geminiApiKey;
  }
  if (!partial.aiModel && partial.geminiModel) {
    merged.aiModel = partial.geminiModel;
  }
  return merged;
}

export async function updateStoredSettings(
  patch: Partial<ExtensionSettings>,
): Promise<ExtensionSettings> {
  const current = await getStoredSettings();
  const next: ExtensionSettings = { ...current, ...patch };
  await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: next });
  return next;
}

export async function getCachedDueMeta(): Promise<{
  dueCount: number;
  lastDueSyncAt: number | null;
}> {
  const data = await chrome.storage.local.get([
    STORAGE_KEYS.DUE_COUNT,
    STORAGE_KEYS.LAST_DUE_SYNC,
  ]);
  const rawDueCount = data[STORAGE_KEYS.DUE_COUNT];
  const rawLastSync = data[STORAGE_KEYS.LAST_DUE_SYNC];
  return {
    dueCount: typeof rawDueCount === 'number' ? rawDueCount : 0,
    lastDueSyncAt: typeof rawLastSync === 'number' ? rawLastSync : null,
  };
}

export async function setCachedDueMeta(dueCount: number): Promise<void> {
  await chrome.storage.local.set({
    [STORAGE_KEYS.DUE_COUNT]: Math.max(0, dueCount),
    [STORAGE_KEYS.LAST_DUE_SYNC]: Date.now(),
  });
}

export async function getPendingWordQueue(): Promise<PendingWordItem[]> {
  const data = await chrome.storage.local.get(STORAGE_KEYS.PENDING_QUEUE);
  const raw = data[STORAGE_KEYS.PENDING_QUEUE];
  return Array.isArray(raw) ? (raw as PendingWordItem[]) : [];
}

export async function setPendingWordQueue(items: PendingWordItem[]): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.PENDING_QUEUE]: items });
}

export async function enqueuePendingWord(item: PendingWordItem): Promise<PendingWordItem[]> {
  const current = await getPendingWordQueue();
  const deduped = current.filter(
    (entry) => entry.word.toLowerCase() !== item.word.toLowerCase(),
  );
  const next = [...deduped, item].slice(-50);
  await setPendingWordQueue(next);
  return next;
}

export async function getCachedSavedWords(): Promise<{
  words: SavedWordGloss[];
  lastWordsSyncAt: number | null;
}> {
  const data = await chrome.storage.local.get([
    STORAGE_KEYS.SAVED_WORDS,
    STORAGE_KEYS.LAST_WORDS_SYNC,
  ]);
  const rawWords = data[STORAGE_KEYS.SAVED_WORDS];
  const rawSync = data[STORAGE_KEYS.LAST_WORDS_SYNC];
  return {
    words: Array.isArray(rawWords) ? (rawWords as SavedWordGloss[]) : [],
    lastWordsSyncAt: typeof rawSync === 'number' ? rawSync : null,
  };
}

export async function setCachedSavedWords(words: SavedWordGloss[]): Promise<SavedWordGloss[]> {
  const deduped = new Map<string, SavedWordGloss>();
  for (const item of words) {
    const cleanWord = item.word?.trim();
    const cleanMeaning = item.meaningVi?.trim();
    if (!cleanWord || !cleanMeaning) continue;
    deduped.set(cleanWord.toLowerCase(), {
      id: item.id,
      word: cleanWord,
      meaningVi: cleanMeaning,
      phonetic: item.phonetic?.trim() || undefined,
      type: item.type?.trim() || undefined,
      example: item.example?.trim() || undefined,
    });
  }
  const normalized = Array.from(deduped.values()).slice(0, MAX_CACHED_SAVED_WORDS);
  await chrome.storage.local.set({
    [STORAGE_KEYS.SAVED_WORDS]: normalized,
    [STORAGE_KEYS.LAST_WORDS_SYNC]: Date.now(),
  });
  return normalized;
}

export async function upsertCachedSavedWords(items: SavedWordGloss[]): Promise<SavedWordGloss[]> {
  const current = await getCachedSavedWords();
  return setCachedSavedWords([...items, ...current.words]);
}

export async function clearCachedSavedWords(): Promise<void> {
  await chrome.storage.local.remove([STORAGE_KEYS.SAVED_WORDS, STORAGE_KEYS.LAST_WORDS_SYNC]);
}

export async function getStateSnapshot(): Promise<ExtensionStateSnapshot> {
  const [auth, settings, dueMeta, queue, savedCache] = await Promise.all([
    getStoredAuth(),
    getStoredSettings(),
    getCachedDueMeta(),
    getPendingWordQueue(),
    getCachedSavedWords(),
  ]);
  return {
    auth,
    settings,
    dueCount: dueMeta.dueCount,
    lastDueSyncAt: dueMeta.lastDueSyncAt,
    pendingQueueCount: queue.length,
    savedWordsCount: savedCache.words.length,
  };
}
