import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  __resetPwaStateForTest,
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
});
