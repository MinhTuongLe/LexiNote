export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

type InstallPromptListener = (event: BeforeInstallPromptEvent | null) => void;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<InstallPromptListener>();
let initialized = false;

const notifyListeners = () => {
  listeners.forEach((listener) => listener(deferredPrompt));
};

export const initPwaInstallListener = (): void => {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notifyListeners();
  });
};

export const subscribePwaInstallPrompt = (listener: InstallPromptListener): (() => void) => {
  initPwaInstallListener();
  listeners.add(listener);
  listener(deferredPrompt);
  return () => {
    listeners.delete(listener);
  };
};

export const triggerPwaInstall = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
  if (!deferredPrompt) return 'unavailable';
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  notifyListeners();
  await promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  return choice.outcome;
};

export const isStandalonePwa = (): boolean => {
  if (typeof window === 'undefined') return false;
  const mediaMatch =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return mediaMatch || iosStandalone;
};

export type PwaPlatform = 'ios' | 'android' | 'desktop';

const getRuntimeNavigatorInfo = (
  ua?: string,
  platform?: string,
  maxTouchPoints?: number,
) => {
  const resolvedUa =
    ua ?? (typeof window !== 'undefined' ? window.navigator.userAgent || '' : '');
  const resolvedPlatform =
    platform ?? (typeof window !== 'undefined' ? window.navigator.platform || '' : '');
  const resolvedTouch =
    maxTouchPoints ??
    (typeof window !== 'undefined' ? window.navigator.maxTouchPoints || 0 : 0);
  return { ua: resolvedUa, platform: resolvedPlatform, maxTouchPoints: resolvedTouch };
};

export const isIosDevice = (
  ua?: string,
  platform?: string,
  maxTouchPoints?: number,
): boolean => {
  const info = getRuntimeNavigatorInfo(ua, platform, maxTouchPoints);
  if (/iPad|iPhone|iPod/i.test(info.ua)) return true;
  // iPadOS 13+ reports Macintosh / MacIntel with multi-touch support
  return info.platform === 'MacIntel' && info.maxTouchPoints > 1;
};

export const isIosSafariBrowser = (
  ua?: string,
  platform?: string,
  maxTouchPoints?: number,
): boolean => {
  const info = getRuntimeNavigatorInfo(ua, platform, maxTouchPoints);
  if (!isIosDevice(info.ua, info.platform, info.maxTouchPoints)) return false;
  return (
    /WebKit/i.test(info.ua) &&
    !/CriOS|FxiOS|OPiOS|EdgiOS|FBAN|FBAV|Zalo|Line\/|Instagram/i.test(info.ua)
  );
};

export const isIosOtherBrowser = (
  ua?: string,
  platform?: string,
  maxTouchPoints?: number,
): boolean => {
  const info = getRuntimeNavigatorInfo(ua, platform, maxTouchPoints);
  return (
    isIosDevice(info.ua, info.platform, info.maxTouchPoints) &&
    !isIosSafariBrowser(info.ua, info.platform, info.maxTouchPoints)
  );
};

export const isAndroidDevice = (ua?: string): boolean => {
  const info = getRuntimeNavigatorInfo(ua);
  return /Android/i.test(info.ua);
};

export const detectPwaPlatform = (
  ua?: string,
  platform?: string,
  maxTouchPoints?: number,
): PwaPlatform => {
  if (isIosDevice(ua, platform, maxTouchPoints)) return 'ios';
  if (isAndroidDevice(ua)) return 'android';
  return 'desktop';
};

export const registerPwaServiceWorker = async (): Promise<ServiceWorkerRegistration | null> => {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (!import.meta.env.PROD) return null;

  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch {
    return null;
  }
};

export const __resetPwaStateForTest = (): void => {
  deferredPrompt = null;
  listeners.clear();
  initialized = false;
};
