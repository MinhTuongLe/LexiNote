import { describe, expect, it, beforeEach } from 'vitest';
import {
  DEFAULT_GEMINI_MODEL,
  GEMINI_API_KEY_STORAGE_KEY,
  GEMINI_MODEL_STORAGE_KEY,
  GEMINI_MODELS,
  clearStoredGeminiApiKey,
  getStoredGeminiApiKey,
  getStoredGeminiModel,
  hasStoredGeminiApiKey,
  isLikelyValidGeminiApiKey,
  maskGeminiApiKey,
  setStoredGeminiApiKey,
  setStoredGeminiModel,
} from './aiSettings';

describe('aiSettings storage utilities', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns empty key and default model when nothing is stored', () => {
    expect(getStoredGeminiApiKey()).toBe('');
    expect(hasStoredGeminiApiKey()).toBe(false);
    expect(getStoredGeminiModel()).toBe(DEFAULT_GEMINI_MODEL);
  });

  it('saves, trims, detects, and clears Gemini API key in localStorage', () => {
    setStoredGeminiApiKey('  AIzaSyDemoKey12345678901234567890  ');

    expect(window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBe(
      'AIzaSyDemoKey12345678901234567890',
    );
    expect(getStoredGeminiApiKey()).toBe('AIzaSyDemoKey12345678901234567890');
    expect(hasStoredGeminiApiKey()).toBe(true);

    clearStoredGeminiApiKey();
    expect(getStoredGeminiApiKey()).toBe('');
    expect(hasStoredGeminiApiKey()).toBe(false);
    expect(window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBeNull();
  });

  it('removes key when saving an empty or whitespace-only string', () => {
    setStoredGeminiApiKey('AIzaSyDemoKey12345678901234567890');
    setStoredGeminiApiKey('   ');
    expect(window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBeNull();
    expect(hasStoredGeminiApiKey()).toBe(false);
  });

  it('persists valid models and falls back to default for unsupported stored values', () => {
    expect(GEMINI_MODELS.map((m) => m.value)).toContain('gemini-2.5-flash');
    expect(GEMINI_MODELS.map((m) => m.value)).toContain('gemini-2.5-flash-lite');

    setStoredGeminiModel('gemini-2.5-flash-lite');
    expect(window.localStorage.getItem(GEMINI_MODEL_STORAGE_KEY)).toBe('gemini-2.5-flash-lite');
    expect(getStoredGeminiModel()).toBe('gemini-2.5-flash-lite');

    window.localStorage.setItem(GEMINI_MODEL_STORAGE_KEY, 'unknown-model');
    expect(getStoredGeminiModel()).toBe(DEFAULT_GEMINI_MODEL);
  });

  it('validates likely Gemini API key format and masks keys safely', () => {
    expect(isLikelyValidGeminiApiKey('')).toBe(false);
    expect(isLikelyValidGeminiApiKey('short-key')).toBe(false);
    expect(isLikelyValidGeminiApiKey('AIzaSyHas Space Inside 1234567890')).toBe(false);
    expect(isLikelyValidGeminiApiKey('AIzaSyValidLookingKey1234567890')).toBe(true);

    expect(maskGeminiApiKey('AIzaSyValidLookingKey1234567890')).toBe('AIza••••7890');
    expect(maskGeminiApiKey('short')).toBe('••••');
    expect(maskGeminiApiKey('')).toBe('');
  });
});
