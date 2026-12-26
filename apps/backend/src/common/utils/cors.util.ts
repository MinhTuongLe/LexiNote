const CHROME_EXTENSION_ORIGIN_REGEX = /^chrome-extension:\/\/([a-p]{32})$/;

export interface CorsOriginPolicy {
  allowedWebOrigins: string[];
  allowChromeExtensions: boolean;
  allowedExtensionIds: string[];
}

export function extractChromeExtensionId(origin: string): string | null {
  const match = CHROME_EXTENSION_ORIGIN_REGEX.exec(origin.trim());
  return match ? match[1] : null;
}

export function isAllowedCorsOrigin(
  origin: string | undefined,
  policy: CorsOriginPolicy,
): boolean {
  if (!origin) {
    return true;
  }

  if (policy.allowedWebOrigins.includes(origin)) {
    return true;
  }

  if (!policy.allowChromeExtensions) {
    return false;
  }

  const extensionId = extractChromeExtensionId(origin);
  if (!extensionId) {
    return false;
  }

  if (
    policy.allowedExtensionIds.length === 0 ||
    policy.allowedExtensionIds.includes('*')
  ) {
    return true;
  }

  return policy.allowedExtensionIds.includes(extensionId);
}
