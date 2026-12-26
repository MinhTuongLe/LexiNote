import { EXTENSION_VERSION, WEB_BRIDGE_EVENTS } from '../shared/constants';
import type {
  AiModel,
  AiProvider,
  ExtensionLocale,
  ExtensionUser,
  GeminiModel,
} from '../shared/types';

// Runs at document_start on LexiNote web origins so the web app can synchronously
// detect extension installation with zero Flash-of-Banner (FOB).
const version = (() => {
  try {
    return chrome.runtime.getManifest().version || EXTENSION_VERSION;
  } catch {
    return EXTENSION_VERSION;
  }
})();

document.documentElement.dataset.lexinoteExtension = version;

interface SyncRequestData {
  type: typeof WEB_BRIDGE_EVENTS.SYNC_REQUEST;
  requestId?: string;
  payload?: {
    token: string;
    refreshToken?: string;
    user: ExtensionUser;
    aiProvider?: AiProvider;
    aiApiKey?: string;
    aiModel?: AiModel;
    geminiApiKey?: string;
    geminiModel?: GeminiModel;
    apiBaseUrl?: string;
    webAppUrl?: string;
    locale?: ExtensionLocale;
    darkTheme?: boolean;
  };
}

window.addEventListener('message', (event: MessageEvent) => {
  if (event.source !== window) return;
  const data = event.data as { type?: string; requestId?: string } | null;
  if (!data || typeof data.type !== 'string') return;

  if (data.type === WEB_BRIDGE_EVENTS.PING) {
    window.postMessage(
      {
        type: WEB_BRIDGE_EVENTS.PONG,
        requestId: data.requestId,
        installed: true,
        version,
      },
      window.location.origin,
    );
    return;
  }

  if (data.type === WEB_BRIDGE_EVENTS.SYNC_REQUEST) {
    const syncMsg = data as SyncRequestData;
    if (!syncMsg.payload?.token || !syncMsg.payload?.user) {
      window.postMessage(
        {
          type: WEB_BRIDGE_EVENTS.SYNC_RESPONSE,
          requestId: syncMsg.requestId,
          ok: false,
          error: 'Missing active LexiNote session.',
        },
        window.location.origin,
      );
      return;
    }

    chrome.runtime
      .sendMessage({
        type: 'SYNC_FROM_WEB',
        payload: syncMsg.payload,
      })
      .then((res) => {
        const result = res as { ok?: boolean; error?: string } | undefined;
        window.postMessage(
          {
            type: WEB_BRIDGE_EVENTS.SYNC_RESPONSE,
            requestId: syncMsg.requestId,
            ok: Boolean(result?.ok),
            version,
            error: result?.error,
          },
          window.location.origin,
        );
      })
      .catch((err) => {
        window.postMessage(
          {
            type: WEB_BRIDGE_EVENTS.SYNC_RESPONSE,
            requestId: syncMsg.requestId,
            ok: false,
            error: err instanceof Error ? err.message : 'Sync failed',
          },
          window.location.origin,
        );
      });
  }
});
