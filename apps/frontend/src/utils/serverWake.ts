import type { FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';

export const SERVER_WAKING_EVENT = 'lexinote:server-waking';
export const SLOW_REQUEST_THRESHOLD_MS = 4500;

let activeSlowCount = 0;

function emitWakeState(waking: boolean): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ waking: boolean }>(SERVER_WAKING_EVENT, {
      detail: { waking },
    }),
  );
}

/**
 * Tracks a potentially slow request (e.g. Render Free Tier cold-start).
 * Emits `{ waking: true }` if the request stays in-flight past `thresholdMs`,
 * and automatically clears once all slow requests settle.
 */
export function beginSlowRequestWatch(thresholdMs = SLOW_REQUEST_THRESHOLD_MS): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  let markedSlow = false;
  let finished = false;

  const timer = window.setTimeout(() => {
    if (finished) return;
    markedSlow = true;
    activeSlowCount += 1;
    if (activeSlowCount === 1) {
      emitWakeState(true);
    }
  }, thresholdMs);

  return () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(timer);
    if (markedSlow) {
      activeSlowCount = Math.max(0, activeSlowCount - 1);
      if (activeSlowCount === 0) {
        emitWakeState(false);
      }
    }
  };
}

export function forceServerWakeBanner(): () => void {
  activeSlowCount += 1;
  if (activeSlowCount === 1) {
    emitWakeState(true);
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeSlowCount = Math.max(0, activeSlowCount - 1);
    if (activeSlowCount === 0) {
      emitWakeState(false);
    }
  };
}

export function resetServerWakeStateForTests(): void {
  activeSlowCount = 0;
}

export function isIdempotentGetRequest(args: string | FetchArgs): boolean {
  if (typeof args === 'string') return true;
  const method = (args.method || 'GET').toUpperCase();
  return method === 'GET' || method === 'HEAD';
}

export function isColdStartTransientError(error: FetchBaseQueryError | undefined): boolean {
  if (!error) return false;
  if (error.status === 'FETCH_ERROR' || error.status === 'TIMEOUT_ERROR') {
    return true;
  }
  return error.status === 502 || error.status === 504;
}
