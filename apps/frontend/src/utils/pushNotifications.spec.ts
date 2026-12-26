import { describe, expect, it } from 'vitest';
import {
  detectFriendlyDeviceLabel,
  getBrowserTimezone,
  urlBase64ToUint8Array,
} from './pushNotifications';

describe('pushNotifications utilities', () => {
  it('converts URL-safe base64 VAPID keys to Uint8Array', () => {
    // "hello" -> aGVsbG8
    const bytes = urlBase64ToUint8Array('aGVsbG8');
    expect(Array.from(bytes)).toEqual([104, 101, 108, 108, 111]);
  });

  it('detects friendly browser + OS labels', () => {
    expect(
      detectFriendlyDeviceLabel(
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
      ),
    ).toBe('Chrome on Linux');
    expect(
      detectFriendlyDeviceLabel(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('Safari on iOS');
  });

  it('resolves a non-empty IANA browser timezone', () => {
    expect(getBrowserTimezone().length).toBeGreaterThan(0);
  });
});
