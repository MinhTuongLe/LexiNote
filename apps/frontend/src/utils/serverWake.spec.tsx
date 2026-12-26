import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import {
  beginSlowRequestWatch,
  forceServerWakeBanner,
  isColdStartTransientError,
  isIdempotentGetRequest,
  resetServerWakeStateForTests,
} from './serverWake';
import ServerWakeBanner from '../components/ServerWakeBanner';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, defaultValue?: string) => defaultValue || _key,
  }),
}));

describe('serverWake utilities & ServerWakeBanner', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetServerWakeStateForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
    resetServerWakeStateForTests();
  });

  it('classifies idempotent GET/HEAD requests and cold-start transient errors accurately', () => {
    expect(isIdempotentGetRequest('/auth/me')).toBe(true);
    expect(isIdempotentGetRequest({ url: '/words', method: 'GET' })).toBe(true);
    expect(isIdempotentGetRequest({ url: '/words', method: 'HEAD' })).toBe(true);
    expect(isIdempotentGetRequest({ url: '/words', method: 'POST' })).toBe(false);
    expect(isIdempotentGetRequest({ url: '/words/1', method: 'DELETE' })).toBe(false);

    expect(isColdStartTransientError({ status: 'FETCH_ERROR', error: 'TypeError' })).toBe(true);
    expect(isColdStartTransientError({ status: 'TIMEOUT_ERROR', error: 'timeout' })).toBe(true);
    expect(isColdStartTransientError({ status: 502, data: null })).toBe(true);
    expect(isColdStartTransientError({ status: 504, data: null })).toBe(true);
    expect(isColdStartTransientError({ status: 503, data: { message: 'Maintenance' } })).toBe(false);
    expect(isColdStartTransientError({ status: 401, data: null })).toBe(false);
    expect(isColdStartTransientError({ status: 500, data: null })).toBe(false);
  });

  it('shows ServerWakeBanner when a request exceeds threshold, supports dismiss, and hides when finished', () => {
    render(<ServerWakeBanner />);
    expect(screen.queryByTestId('server-wake-banner')).not.toBeInTheDocument();

    let stopWatch!: () => void;
    act(() => {
      stopWatch = beginSlowRequestWatch(1000);
      vi.advanceTimersByTime(999);
    });
    expect(screen.queryByTestId('server-wake-banner')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(5);
    });
    expect(screen.getByTestId('server-wake-banner')).toHaveTextContent(
      /Waking up LexiNote server/i,
    );

    // Dismiss hides temporarily
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('server-wake-banner')).not.toBeInTheDocument();

    // Settling clears state so a future slow request shows again
    act(() => {
      stopWatch();
    });
    let releaseForce!: () => void;
    act(() => {
      releaseForce = forceServerWakeBanner();
    });
    expect(screen.getByTestId('server-wake-banner')).toBeInTheDocument();

    act(() => {
      releaseForce();
    });
    expect(screen.queryByTestId('server-wake-banner')).not.toBeInTheDocument();
  });
});
