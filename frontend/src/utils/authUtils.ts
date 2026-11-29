import type { User } from '../store/authSlice';

/**
 * Check if the user has already seen the onboarding guide.
 * Evaluates both local storage cache and database user settings.
 */
export const checkHasSeenGuide = (user: User | null, totalWords?: number): boolean => {
  if (!user) return false;

  const userIdKey = user.id || user.email || 'unknown';
  const storageKey = `hasSeenGuide_${userIdKey}`;
  const locallySeen = localStorage.getItem(storageKey) === 'true';

  const rawSettings = (user.settings || {}) as Record<string, unknown> & {
    preferences?: { hasSeenGuide?: boolean };
  };
  const remotelySeen = rawSettings.preferences?.hasSeenGuide === true || rawSettings.hasSeenGuide === true;

  const hasExistingWords = typeof totalWords === 'number' && totalWords > 0;
  if (remotelySeen || hasExistingWords) {
    markGuideAsSeenLocal(user);
    return true;
  }

  return Boolean(locallySeen || remotelySeen);
};

/**
 * Mark the onboarding guide as seen in local storage for immediate persistence.
 */
export const markGuideAsSeenLocal = (user: User | null): void => {
  if (!user) return;
  const userIdKey = user.id || user.email || 'unknown';
  const storageKey = `hasSeenGuide_${userIdKey}`;
  localStorage.setItem(storageKey, 'true');
};
