import { describe, expect, it, beforeEach } from 'vitest';
import {
  EXTENSION_BANNER_DISMISSED_KEY,
  LATEST_EXTENSION_VERSION,
  compareSemver,
  dismissExtensionBanner,
  dismissExtensionUpdateBanner,
  getInstalledExtensionVersion,
  isChromiumDesktopBrowser,
  isExtensionBannerDismissed,
  isExtensionUpdateAvailable,
  resetExtensionBannerDismissed,
  shouldShowExtensionNudge,
  shouldShowExtensionUpdateNotice,
  syncSessionToExtension,
} from './extensionUtils';

describe('extensionUtils', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.lexinoteExtension;
  });

  it('detects desktop Chromium browsers and excludes mobile, Safari, and Firefox', () => {
    expect(
      isChromiumDesktopBrowser(
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      ),
    ).toBe(true);
    expect(
      isChromiumDesktopBrowser(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      ),
    ).toBe(true);
    expect(
      isChromiumDesktopBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
      ),
    ).toBe(false);
    expect(
      isChromiumDesktopBrowser(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36',
      ),
    ).toBe(false);
    expect(
      isChromiumDesktopBrowser(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15',
      ),
    ).toBe(false);
    expect(
      isChromiumDesktopBrowser(
        'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0',
      ),
    ).toBe(false);
  });

  it('reads installed extension version synchronously and suppresses nudge when installed or dismissed', () => {
    const chromeDesktopUa =
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';

    expect(getInstalledExtensionVersion()).toBeNull();
    expect(shouldShowExtensionNudge(chromeDesktopUa)).toBe(true);

    // Dismissing suppresses nudge
    dismissExtensionBanner();
    expect(window.localStorage.getItem(EXTENSION_BANNER_DISMISSED_KEY)).toBe('1');
    expect(isExtensionBannerDismissed()).toBe(true);
    expect(shouldShowExtensionNudge(chromeDesktopUa)).toBe(false);

    // Resetting re-enables until extension is detected
    resetExtensionBannerDismissed();
    expect(shouldShowExtensionNudge(chromeDesktopUa)).toBe(true);

    // Extension content script marker immediately suppresses nudge (zero FOB)
    document.documentElement.dataset.lexinoteExtension = '1.0.0';
    expect(getInstalledExtensionVersion()).toBe('1.0.0');
    expect(shouldShowExtensionNudge(chromeDesktopUa)).toBe(false);
  });

  it('detects outdated installed extension versions and respects per-version dismissal', () => {
    expect(compareSemver('1.0.0', '1.1.0')).toBe(-1);
    expect(compareSemver('1.1.0', '1.1.0')).toBe(0);
    expect(compareSemver('1.2.0', '1.1.0')).toBe(1);

    expect(isExtensionUpdateAvailable(null)).toBe(false);
    expect(isExtensionUpdateAvailable('1.0.0', '1.1.0')).toBe(true);
    expect(isExtensionUpdateAvailable('1.1.0', '1.1.0')).toBe(false);

    document.documentElement.dataset.lexinoteExtension = '1.0.0';
    expect(shouldShowExtensionUpdateNotice()).toBe(true);

    dismissExtensionUpdateBanner(LATEST_EXTENSION_VERSION);
    expect(shouldShowExtensionUpdateNotice()).toBe(false);

    // Future release version re-enables notice automatically
    expect(shouldShowExtensionUpdateNotice('1.0.0', '1.2.0')).toBe(true);
  });

  it('completes 1-click postMessage sync handshake with web-bridge', async () => {
    const listener = (event: MessageEvent) => {
      const data = event.data as { type?: string; requestId?: string };
      if (data?.type === 'LEXINOTE_EXTENSION_SYNC_REQUEST') {
        window.postMessage(
          {
            type: 'LEXINOTE_EXTENSION_SYNC_RESPONSE',
            requestId: data.requestId,
            ok: true,
            version: '1.0.0',
          },
          '*',
        );
      }
    };
    window.addEventListener('message', listener);

    try {
      const result = await syncSessionToExtension({
        token: 'jwt-token',
        refreshToken: 'refresh-tok',
        user: { id: 1, email: 'a@b.com', fullName: 'Alice' },
        geminiApiKey: 'AIzaSySyncKey12345678901234567890',
        geminiModel: 'gemini-2.5-flash',
      });
      expect(result.ok).toBe(true);
      expect(result.version).toBe('1.0.0');
    } finally {
      window.removeEventListener('message', listener);
    }
  });
});
