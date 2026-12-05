interface ApiErrorPayload {
  message?: string | string[];
  code?: string;
}

interface ApiErrorLike {
  data?: ApiErrorPayload;
  message?: string | string[];
}

const normalizeMessage = (message: unknown): string | undefined => {
  if (typeof message === 'string') {
    const trimmed = message.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (Array.isArray(message)) {
    const joined = message
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim())
      .join(', ');
    return joined.length > 0 ? joined : undefined;
  }
  return undefined;
};

export const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (typeof error !== 'object' || error === null) return fallback;

  const candidate = error as ApiErrorLike;
  return (
    normalizeMessage(candidate.data?.message) ||
    normalizeMessage(candidate.message) ||
    fallback
  );
};

export const getApiErrorPayload = (error: unknown): ApiErrorPayload | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  return (error as ApiErrorLike).data;
};
