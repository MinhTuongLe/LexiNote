import {
  aiExtractRequest,
  aiLookupRequest,
  ApiHttpError,
  createWordRequest,
  getDueReviewsRequest,
  getWordsForHighlightRequest,
  importWordsRequest,
  loginRequest,
  lookupFreeDictionary,
  submitReviewRequest,
} from '../shared/apiClient';
import {
  AI_PROVIDER_BADGE_LABELS,
  DUE_ALARM_NAME,
  DUE_ALARM_PERIOD_MINUTES,
  SAVED_WORDS_SYNC_TTL_MS,
} from '../shared/constants';
import {
  clearCachedSavedWords,
  enqueuePendingWord,
  getCachedDueMeta,
  getCachedSavedWords,
  getPendingWordQueue,
  getStateSnapshot,
  getStoredAuth,
  getStoredSettings,
  setCachedDueMeta,
  setCachedSavedWords,
  setPendingWordQueue,
  setStoredAuth,
  updateStoredSettings,
  upsertCachedSavedWords,
} from '../shared/storage';
import type { ExtensionMessage, SavedWordGloss } from '../shared/types';

const MENU_SAVE_WORD = 'lexinote-save-word';
const MENU_AI_EXTRACT = 'lexinote-ai-extract';

async function updateBadge(count: number): Promise<void> {
  try {
    await chrome.action.setBadgeBackgroundColor({ color: '#FF7096' });
    await chrome.action.setBadgeText({
      text: count > 0 ? (count > 99 ? '99+' : String(count)) : '',
    });
  } catch {
    // Ignore badge updates if browser context is closing.
  }
}

async function syncDueBadgeFromServer(): Promise<number> {
  const [auth, settings] = await Promise.all([getStoredAuth(), getStoredSettings()]);
  if (!auth) {
    await updateBadge(0);
    return 0;
  }

  try {
    const due = await getDueReviewsRequest(
      settings.apiBaseUrl,
      auth,
      async (refreshed) => {
        await setStoredAuth(refreshed);
      },
    );
    const count = Array.isArray(due) ? due.length : 0;
    await setCachedDueMeta(count);
    await updateBadge(count);
    return count;
  } catch {
    const cached = await getCachedDueMeta();
    await updateBadge(cached.dueCount);
    return cached.dueCount;
  }
}

async function syncSavedWordsFromServer(forceRefresh = false): Promise<{
  words: SavedWordGloss[];
  lastWordsSyncAt: number | null;
}> {
  const [auth, settings, cached] = await Promise.all([
    getStoredAuth(),
    getStoredSettings(),
    getCachedSavedWords(),
  ]);
  if (!auth) {
    return { words: [], lastWordsSyncAt: null };
  }

  const isCacheFresh =
    !forceRefresh &&
    cached.lastWordsSyncAt !== null &&
    Date.now() - cached.lastWordsSyncAt < SAVED_WORDS_SYNC_TTL_MS;

  if (isCacheFresh) {
    return cached;
  }

  try {
    const fetched = await getWordsForHighlightRequest(
      settings.apiBaseUrl,
      auth,
      async (refreshed) => {
        await setStoredAuth(refreshed);
      },
    );
    const stored = await setCachedSavedWords(fetched);
    return { words: stored, lastWordsSyncAt: Date.now() };
  } catch {
    return cached;
  }
}

async function flushPendingWordQueue(): Promise<{ synced: number; remaining: number }> {
  const [auth, settings, queue] = await Promise.all([
    getStoredAuth(),
    getStoredSettings(),
    getPendingWordQueue(),
  ]);
  if (!auth || queue.length === 0) {
    return { synced: 0, remaining: queue.length };
  }

  const remaining = [];
  let synced = 0;

  for (const item of queue) {
    try {
      await createWordRequest(
        settings.apiBaseUrl,
        auth,
        {
          word: item.word,
          meaningVi: item.meaningVi,
          example: item.example,
          type: item.type,
          phonetic: item.phonetic,
          audioUrl: item.audioUrl,
        },
        async (refreshed) => {
          await setStoredAuth(refreshed);
        },
      );
      synced += 1;
    } catch (error) {
      if (error instanceof ApiHttpError && error.status === 409) {
        // Duplicate word already exists in user's library — drop from queue.
        continue;
      }
      remaining.push(item);
    }
  }

  await setPendingWordQueue(remaining);
  return { synced, remaining: remaining.length };
}

async function setupContextMenusAndAlarms(): Promise<void> {
  try {
    await chrome.contextMenus.removeAll();
    chrome.contextMenus.create({
      id: MENU_SAVE_WORD,
      title: 'Save "%s" to LexiNote',
      contexts: ['selection'],
    });
    chrome.contextMenus.create({
      id: MENU_AI_EXTRACT,
      title: 'LexiNote: AI Smart Extract selection',
      contexts: ['selection'],
    });
  } catch {
    // Ignore context menu setup errors in unsupported contexts.
  }

  // Sync due badge every 90 minutes (friendly to Render Free Tier sleep schedule)
  chrome.alarms.create(DUE_ALARM_NAME, {
    periodInMinutes: DUE_ALARM_PERIOD_MINUTES,
  });

  const cached = await getCachedDueMeta();
  await updateBadge(cached.dueCount);
}

chrome.runtime.onInstalled.addListener(() => {
  void setupContextMenusAndAlarms();
});

chrome.runtime.onStartup.addListener(() => {
  void setupContextMenusAndAlarms().then(() => flushPendingWordQueue());
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === DUE_ALARM_NAME) {
    void flushPendingWordQueue().then(() => syncDueBadgeFromServer());
  }
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id || !info.selectionText) return;
  const mode = info.menuItemId === MENU_AI_EXTRACT ? 'extract' : 'save';
  void chrome.tabs.sendMessage(tab.id, {
    type: 'LEXINOTE_OPEN_WIDGET',
    mode,
    selectionText: info.selectionText,
  });
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== 'quick-save-selection') return;
  void chrome.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
    const tabId = tabs[0]?.id;
    if (!tabId) return;
    void chrome.tabs.sendMessage(tabId, {
      type: 'LEXINOTE_OPEN_WIDGET',
      mode: 'auto',
    });
  });
});

async function handleMessage(message: ExtensionMessage): Promise<unknown> {
  switch (message.type) {
    case 'GET_STATE': {
      return { ok: true, data: await getStateSnapshot() };
    }

    case 'LOGIN': {
      const settings = await getStoredSettings();
      const auth = await loginRequest(settings.apiBaseUrl, message.email, message.password);
      await setStoredAuth(auth);
      await flushPendingWordQueue();
      await syncDueBadgeFromServer();
      return { ok: true, data: await getStateSnapshot() };
    }

    case 'LOGOUT': {
      await setStoredAuth(null);
      await setCachedDueMeta(0);
      await clearCachedSavedWords();
      await updateBadge(0);
      return { ok: true, data: await getStateSnapshot() };
    }

    case 'UPDATE_SETTINGS': {
      const settings = await updateStoredSettings(message.settings);
      if (message.settings.highlightSavedWords === true) {
        await syncSavedWordsFromServer(false);
      }
      return { ok: true, data: settings };
    }

    case 'SYNC_FROM_WEB': {
      const { payload } = message;
      await setStoredAuth({
        token: payload.token,
        refreshToken: payload.refreshToken,
        user: payload.user,
      });
      const syncedProvider = payload.aiProvider ?? 'gemini';
      const syncedApiKey =
        payload.aiApiKey !== undefined ? payload.aiApiKey : payload.geminiApiKey;
      const syncedModel = payload.aiModel ?? payload.geminiModel;
      await updateStoredSettings({
        ...(payload.aiProvider ? { aiProvider: syncedProvider } : {}),
        ...(syncedApiKey !== undefined ? { aiApiKey: syncedApiKey } : {}),
        ...(syncedModel ? { aiModel: syncedModel } : {}),
        ...(payload.geminiApiKey !== undefined ? { geminiApiKey: payload.geminiApiKey } : {}),
        ...(payload.geminiModel ? { geminiModel: payload.geminiModel } : {}),
        ...(payload.apiBaseUrl ? { apiBaseUrl: payload.apiBaseUrl } : {}),
        ...(payload.webAppUrl ? { webAppUrl: payload.webAppUrl } : {}),
        ...(payload.locale ? { locale: payload.locale } : {}),
        ...(typeof payload.darkTheme === 'boolean' ? { darkTheme: payload.darkTheme } : {}),
      });
      await flushPendingWordQueue();
      await syncDueBadgeFromServer();
      return { ok: true, data: await getStateSnapshot() };
    }

    case 'LOOKUP_WORD': {
      const [auth, settings, dict] = await Promise.all([
        getStoredAuth(),
        getStoredSettings(),
        lookupFreeDictionary(message.word),
      ]);
      const userAiKey = (settings.aiApiKey || settings.geminiApiKey || '').trim();
      if (auth && userAiKey) {
        try {
          const aiRes = await aiLookupRequest(
            settings.apiBaseUrl,
            auth,
            {
              word: message.word,
              contextSentence: message.contextSentence,
              aiProvider: settings.aiProvider,
              aiApiKey: userAiKey,
              aiModel: settings.aiModel || settings.geminiModel,
            },
            async (refreshed) => {
              await setStoredAuth(refreshed);
            },
          );
          if (aiRes?.ok && aiRes.entry) {
            return {
              ok: true,
              data: {
                ...dict,
                meaningViSuggestion: aiRes.entry.meaningVi || dict.meaningViSuggestion,
                phonetic: dict.phonetic || aiRes.entry.phonetic,
                type: aiRes.entry.type || dict.type,
                definitionEn: aiRes.entry.definitionEn || dict.definitionEn,
                sourceLabel: aiRes.source ? AI_PROVIDER_BADGE_LABELS[aiRes.source] : undefined,
              },
            };
          }
        } catch {
          // Fall back gracefully to Free Dictionary + MyMemory
        }
      }
      return { ok: true, data: dict };
    }

    case 'SAVE_WORD': {
      const [auth, settings] = await Promise.all([getStoredAuth(), getStoredSettings()]);
      if (!auth) {
        return { ok: false, error: 'Please sign in to LexiNote first.', code: 'AUTH_REQUIRED' };
      }

      try {
        const created = await createWordRequest(
          settings.apiBaseUrl,
          auth,
          message.payload,
          async (refreshed) => {
            await setStoredAuth(refreshed);
          },
        );
        const cached = await getCachedDueMeta();
        const nextDue = cached.dueCount + 1;
        await setCachedDueMeta(nextDue);
        await updateBadge(nextDue);
        await upsertCachedSavedWords([
          {
            id: created?.id,
            word: message.payload.word,
            meaningVi: message.payload.meaningVi,
            phonetic: message.payload.phonetic,
            type: message.payload.type,
            example: message.payload.example,
          },
        ]);
        return { ok: true, data: created, queued: false };
      } catch (error) {
        if (error instanceof ApiHttpError && error.status === 409) {
          return { ok: false, error: 'This word is already in your LexiNote library.', code: 'DUPLICATE' };
        }
        if (error instanceof ApiHttpError && error.status >= 400 && error.status < 500) {
          return { ok: false, error: error.message, code: 'CLIENT_ERROR' };
        }
        // Network / Render cold-start fallback: queue locally so user never loses the word.
        await enqueuePendingWord({ ...message.payload, queuedAt: Date.now() });
        return {
          ok: true,
          queued: true,
          message: 'Saved locally and queued for sync while server wakes up.',
        };
      }
    }

    case 'IMPORT_WORDS': {
      const [auth, settings] = await Promise.all([getStoredAuth(), getStoredSettings()]);
      if (!auth) {
        return { ok: false, error: 'Please sign in to LexiNote first.', code: 'AUTH_REQUIRED' };
      }
      const res = await importWordsRequest(
        settings.apiBaseUrl,
        auth,
        message.words,
        async (refreshed) => {
          await setStoredAuth(refreshed);
        },
      );
      if (res.imported > 0) {
        const cached = await getCachedDueMeta();
        const nextDue = cached.dueCount + res.imported;
        await setCachedDueMeta(nextDue);
        await updateBadge(nextDue);
        await upsertCachedSavedWords(
          message.words.map((w) => ({
            word: w.word,
            meaningVi: w.meaningVi,
            phonetic: w.phonetic,
            type: w.type,
            example: w.example,
          })),
        );
      }
      return { ok: true, data: res };
    }

    case 'AI_EXTRACT': {
      const [auth, settings] = await Promise.all([getStoredAuth(), getStoredSettings()]);
      if (!auth) {
        return { ok: false, error: 'Please sign in to LexiNote first.', code: 'AUTH_REQUIRED' };
      }
      const res = await aiExtractRequest(
        settings.apiBaseUrl,
        auth,
        {
          text: message.text,
          maxWords: message.maxWords ?? 8,
          aiProvider: settings.aiProvider,
          aiApiKey: settings.aiApiKey || settings.geminiApiKey,
          aiModel: settings.aiModel || settings.geminiModel,
        },
        async (refreshed) => {
          await setStoredAuth(refreshed);
        },
      );
      return { ok: true, data: res };
    }

    case 'GET_DUE_REVIEWS': {
      const [auth, settings] = await Promise.all([getStoredAuth(), getStoredSettings()]);
      if (!auth) {
        return { ok: false, error: 'Please sign in to LexiNote first.', code: 'AUTH_REQUIRED' };
      }
      const due = await getDueReviewsRequest(
        settings.apiBaseUrl,
        auth,
        async (refreshed) => {
          await setStoredAuth(refreshed);
        },
      );
      const count = Array.isArray(due) ? due.length : 0;
      await setCachedDueMeta(count);
      await updateBadge(count);
      return { ok: true, data: due };
    }

    case 'SUBMIT_REVIEW': {
      const [auth, settings] = await Promise.all([getStoredAuth(), getStoredSettings()]);
      if (!auth) {
        return { ok: false, error: 'Please sign in to LexiNote first.', code: 'AUTH_REQUIRED' };
      }
      const res = await submitReviewRequest(
        settings.apiBaseUrl,
        auth,
        message.reviewId,
        message.quality,
        async (refreshed) => {
          await setStoredAuth(refreshed);
        },
      );
      const cached = await getCachedDueMeta();
      const nextCount = Math.max(0, cached.dueCount - 1);
      await setCachedDueMeta(nextCount);
      await updateBadge(nextCount);
      return { ok: true, data: res };
    }

    case 'FLUSH_QUEUE': {
      const res = await flushPendingWordQueue();
      return { ok: true, data: res };
    }

    case 'GET_SAVED_WORDS': {
      const data = await syncSavedWordsFromServer(Boolean(message.forceRefresh));
      return { ok: true, data };
    }
  }
}

chrome.runtime.onMessage.addListener((rawMessage, _sender, sendResponse) => {
  const message = rawMessage as ExtensionMessage;
  if (!message || typeof message.type !== 'string') return false;

  handleMessage(message)
    .then((result) => sendResponse(result))
    .catch((err) => {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : 'Unexpected extension error',
      });
    });

  return true;
});
