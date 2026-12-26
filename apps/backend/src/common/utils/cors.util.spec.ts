import {
  extractChromeExtensionId,
  isAllowedCorsOrigin,
  type CorsOriginPolicy,
} from './cors.util';

describe('cors.util', () => {
  const validExtId = 'abcdefghijklmnopabcdefghijklmnop';
  const otherExtId = 'ponmlkjihgfedcbaponmlkjihgfedcba';

  const basePolicy: CorsOriginPolicy = {
    allowedWebOrigins: ['https://lexi-note.vercel.app'],
    allowChromeExtensions: true,
    allowedExtensionIds: [],
  };

  it('extracts valid 32-char a-p Chrome extension IDs and rejects malformed origins', () => {
    expect(extractChromeExtensionId(`chrome-extension://${validExtId}`)).toBe(
      validExtId,
    );
    expect(extractChromeExtensionId('chrome-extension://short')).toBeNull();
    expect(
      extractChromeExtensionId(
        'chrome-extension://zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz',
      ),
    ).toBeNull();
    expect(
      extractChromeExtensionId(`chrome-extension://${validExtId}/popup.html`),
    ).toBeNull();
    expect(extractChromeExtensionId('https://evil.com')).toBeNull();
  });

  it('allows requests without Origin header and configured web origins', () => {
    expect(isAllowedCorsOrigin(undefined, basePolicy)).toBe(true);
    expect(
      isAllowedCorsOrigin('https://lexi-note.vercel.app', basePolicy),
    ).toBe(true);
    expect(isAllowedCorsOrigin('https://evil.example.com', basePolicy)).toBe(
      false,
    );
  });

  it('allows valid chrome-extension origins when enabled with open extension list', () => {
    expect(
      isAllowedCorsOrigin(`chrome-extension://${validExtId}`, basePolicy),
    ).toBe(true);
    expect(isAllowedCorsOrigin('chrome-extension://invalid', basePolicy)).toBe(
      false,
    );
  });

  it('restricts chrome-extension origins to ALLOWED_EXTENSION_IDS when specified', () => {
    const restricted: CorsOriginPolicy = {
      ...basePolicy,
      allowedExtensionIds: [validExtId],
    };

    expect(
      isAllowedCorsOrigin(`chrome-extension://${validExtId}`, restricted),
    ).toBe(true);
    expect(
      isAllowedCorsOrigin(`chrome-extension://${otherExtId}`, restricted),
    ).toBe(false);
  });

  it('blocks chrome-extension origins when ALLOW_CHROME_EXTENSIONS is disabled', () => {
    const disabled: CorsOriginPolicy = {
      ...basePolicy,
      allowChromeExtensions: false,
    };

    expect(
      isAllowedCorsOrigin(`chrome-extension://${validExtId}`, disabled),
    ).toBe(false);
  });
});
