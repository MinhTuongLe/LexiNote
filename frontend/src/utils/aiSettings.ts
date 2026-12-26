import type { GeminiModel } from '../types';

export const GEMINI_API_KEY_STORAGE_KEY = 'lexinote_gemini_api_key';
export const GEMINI_MODEL_STORAGE_KEY = 'lexinote_gemini_model';
export const DEFAULT_GEMINI_MODEL: GeminiModel = 'gemini-2.5-flash';
export const GOOGLE_AI_STUDIO_URL = 'https://aistudio.google.com/apikey';

export interface GeminiModelOption {
  value: GeminiModel;
  labelKey: string;
  defaultLabel: string;
}

export const GEMINI_MODELS: readonly GeminiModelOption[] = [
  {
    value: 'gemini-2.5-flash',
    labelKey: 'settings.ai_model_flash',
    defaultLabel: 'Gemini 2.5 Flash (Balanced)',
  },
  {
    value: 'gemini-2.5-flash-lite',
    labelKey: 'settings.ai_model_flash_lite',
    defaultLabel: 'Gemini 2.5 Flash-Lite (Fast & Light)',
  },
  {
    value: 'gemini-2.0-flash',
    labelKey: 'settings.ai_model_2_flash',
    defaultLabel: 'Gemini 2.0 Flash',
  },
] as const;

const ALLOWED_MODEL_SET = new Set<string>(GEMINI_MODELS.map((m) => m.value));

export function isGeminiModel(value: string): value is GeminiModel {
  return ALLOWED_MODEL_SET.has(value);
}

export function getStoredGeminiApiKey(): string {
  try {
    return (window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredGeminiApiKey(apiKey: string): void {
  const trimmed = apiKey.trim();
  try {
    if (!trimmed) {
      window.localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
  } catch {
    // Ignore storage quota / privacy mode errors gracefully.
  }
}

export function clearStoredGeminiApiKey(): void {
  try {
    window.localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully.
  }
}

export function hasStoredGeminiApiKey(): boolean {
  return getStoredGeminiApiKey().length > 0;
}

export function getStoredGeminiModel(): GeminiModel {
  try {
    const raw = (window.localStorage.getItem(GEMINI_MODEL_STORAGE_KEY) || '').trim();
    return isGeminiModel(raw) ? raw : DEFAULT_GEMINI_MODEL;
  } catch {
    return DEFAULT_GEMINI_MODEL;
  }
}

export function setStoredGeminiModel(model: GeminiModel): void {
  if (!isGeminiModel(model)) return;
  try {
    window.localStorage.setItem(GEMINI_MODEL_STORAGE_KEY, model);
  } catch {
    // Ignore storage errors gracefully.
  }
}

export function isLikelyValidGeminiApiKey(apiKey: string): boolean {
  const trimmed = apiKey.trim();
  if (trimmed.length < 20) return false;
  return !/\s/.test(trimmed);
}

export function maskGeminiApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 10) return '••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}
