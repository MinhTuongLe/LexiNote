import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  __resetPwaStateForTest,
  detectPwaPlatform,
  isAndroidDevice,
  isIosDevice,
  isIosOtherBrowser,
  isIosSafariBrowser,
  isStandalonePwa,
  subscribePwaInstallPrompt,
  triggerPwaInstall,
  type BeforeInstallPromptEvent,
} from './pwa';

describe('pwa utilities', () => {
  beforeEach(() => {
    __resetPwaStateForTest();
  });

  it('captures beforeinstallprompt event and resolves accepted install outcome', async () => {
    const received: Array<BeforeInstallPromptEvent | null> = [];
    const unsubscribe = subscribePwaInstallPrompt((ev) => received.push(ev));

    const promptMock = vi.fn().mockResolvedValue(undefined);
    const installEvent = new Event('beforeinstallprompt', { cancelable: true }) as BeforeInstallPromptEvent;
    Object.defineProperty(installEvent, 'prompt', { value: promptMock });
    Object.defineProperty(installEvent, 'userChoice', {
      value: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
    });

    window.dispatchEvent(installEvent);

    expect(installEvent.defaultPrevented).toBe(true);
    expect(received.at(-1)).toBe(installEvent);

    const outcome = await triggerPwaInstall();
    expect(promptMock).toHaveBeenCalledTimes(1);
    expect(outcome).toBe('accepted');
    expect(await triggerPwaInstall()).toBe('unavailable');

    unsubscribe();
  });

  it('detects standalone display mode via matchMedia', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
    expect(isStandalonePwa()).toBe(true);

    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia;
    expect(isStandalonePwa()).toBe(false);

    window.matchMedia = originalMatchMedia;
  });

  it('detects iOS Safari, iPadOS, iOS in-app/Chrome browsers, Android, and Desktop platforms accurately', () => {
    const iphoneSafari =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
    const iphoneChrome =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0.6312.52 Mobile/15E148 Safari/604.1';
    const iphoneZalo =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo/24.03.01';
    const ipadDesktopMode =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
    const androidChrome =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';
    const desktopChrome =
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

    expect(isIosDevice(iphoneSafari, 'iPhone', 5)).toBe(true);
    expect(isIosSafariBrowser(iphoneSafari, 'iPhone', 5)).toBe(true);
    expect(isIosOtherBrowser(iphoneSafari, 'iPhone', 5)).toBe(false);
    expect(detectPwaPlatform(iphoneSafari, 'iPhone', 5)).toBe('ios');

    expect(isIosDevice(iphoneChrome, 'iPhone', 5)).toBe(true);
    expect(isIosSafariBrowser(iphoneChrome, 'iPhone', 5)).toBe(false);
    expect(isIosOtherBrowser(iphoneChrome, 'iPhone', 5)).toBe(true);

    expect(isIosOtherBrowser(iphoneZalo, 'iPhone', 5)).toBe(true);

    expect(isIosDevice(ipadDesktopMode, 'MacIntel', 5)).toBe(true);
    expect(isIosSafariBrowser(ipadDesktopMode, 'MacIntel', 5)).toBe(true);
    expect(detectPwaPlatform(ipadDesktopMode, 'MacIntel', 5)).toBe('ios');

    expect(isAndroidDevice(androidChrome)).toBe(true);
    expect(detectPwaPlatform(androidChrome, 'Linux armv8l', 5)).toBe('android');

    expect(isIosDevice(desktopChrome, 'Linux x86_64', 0)).toBe(false);
    expect(detectPwaPlatform(desktopChrome, 'Linux x86_64', 0)).toBe('desktop');
  });
});
