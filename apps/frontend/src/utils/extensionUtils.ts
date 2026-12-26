import type { AiModel, AiProvider, GeminiModel } from '../types';

export const EXTENSION_DOWNLOAD_URL = '/downloads/lexinote-extension.zip';
export const CHROME_EXTENSIONS_URL = 'chrome://extensions';
export const EXTENSION_BANNER_DISMISSED_KEY = 'lexinote_extension_banner_dismissed';

export const EXTENSION_BRIDGE_EVENTS = {
  SYNC_REQUEST: 'LEXINOTE_EXTENSION_SYNC_REQUEST',
  SYNC_RESPONSE: 'LEXINOTE_EXTENSION_SYNC_RESPONSE',
  PING: 'LEXINOTE_EXTENSION_PING',
  PONG: 'LEXINOTE_EXTENSION_PONG',
} as const;

export function isChromiumDesktopBrowser(userAgent?: string): boolean {
  const ua =
    userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  if (!ua) return false;

  const isMobileOrTablet = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua);
  if (isMobileOrTablet) return false;

  const isFirefox = /Firefox\//i.test(ua);
  if (isFirefox) return false;

  // Chromium browsers include Chrome/ or Chromium/ or Edg/ or OPR/
  return /(Chrome|Chromium|Edg|OPR|Brave|CocCoc)\//i.test(ua);
}

export function getInstalledExtensionVersion(): string | null {
  if (typeof document === 'undefined') return null;
  const version = document.documentElement.dataset.lexinoteExtension?.trim();
  return version || null;
}

export function isExtensionBannerDismissed(): boolean {
  try {
    return window.localStorage.getItem(EXTENSION_BANNER_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissExtensionBanner(): void {
  try {
    window.localStorage.setItem(EXTENSION_BANNER_DISMISSED_KEY, '1');
  } catch {
    // Ignore storage quota errors
  }
}

export function resetExtensionBannerDismissed(): void {
  try {
    window.localStorage.removeItem(EXTENSION_BANNER_DISMISSED_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function shouldShowExtensionNudge(userAgent?: string): boolean {
  return (
    isChromiumDesktopBrowser(userAgent) &&
    !getInstalledExtensionVersion() &&
    !isExtensionBannerDismissed()
  );
}

export interface SyncSessionPayload {
  token: string;
  refreshToken?: string | null;
  user: {
    id: number;
    email: string;
    fullName: string;
    avatar?: string;
  };
  aiProvider?: AiProvider;
  aiApiKey?: string;
  aiModel?: AiModel;
  geminiApiKey?: string;
  geminiModel?: GeminiModel;
  apiBaseUrl?: string;
  webAppUrl?: string;
  locale?: 'en' | 'vi';
  darkTheme?: boolean;
}

export interface SyncSessionResult {
  ok: boolean;
  version?: string;
  error?: string;
}

export function syncSessionToExtension(
  payload: SyncSessionPayload,
  timeoutMs = 3000,
): Promise<SyncSessionResult> {
  return new Promise((resolve) => {
    const requestId = `sync_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let settled = false;

    const cleanup = () => {
      window.removeEventListener('message', handleMessage);
      window.clearTimeout(timer);
    };

    const targetOrigin =
      window.location.origin && window.location.origin !== 'null'
        ? window.location.origin
        : '*';

    const handleMessage = (event: MessageEvent) => {
      if (event.source && event.source !== window) return;
      const data = event.data as {
        type?: string;
        requestId?: string;
        ok?: boolean;
        version?: string;
        error?: string;
      } | null;

      if (
        !data ||
        data.type !== EXTENSION_BRIDGE_EVENTS.SYNC_RESPONSE ||
        data.requestId !== requestId
      ) {
        return;
      }

      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        ok: Boolean(data.ok),
        version: data.version,
        error: data.error,
      });
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        ok: false,
        error: 'Extension did not respond. Please reload this tab after loading the extension.',
      });
    }, timeoutMs);

    window.addEventListener('message', handleMessage);

    window.postMessage(
      {
        type: EXTENSION_BRIDGE_EVENTS.SYNC_REQUEST,
        requestId,
        payload: {
          ...payload,
          refreshToken: payload.refreshToken || undefined,
        },
      },
      targetOrigin,
    );
  });
}
