import { describe, expect, it, beforeEach } from 'vitest';
import {
  AI_API_KEY_STORAGE_KEYS,
  AI_MODEL_STORAGE_KEYS,
  AI_PROVIDER_STORAGE_KEY,
  DEFAULT_AI_PROVIDER,
  DEFAULT_GEMINI_MODEL,
  GEMINI_API_KEY_STORAGE_KEY,
  GEMINI_MODEL_STORAGE_KEY,
  GEMINI_MODELS,
  clearStoredAiApiKey,
  clearStoredGeminiApiKey,
  getStoredAiApiKey,
  getStoredAiModel,
  getStoredAiProvider,
  getStoredGeminiApiKey,
  getStoredGeminiModel,
  hasStoredAiApiKey,
  hasStoredGeminiApiKey,
  isLikelyValidGeminiApiKey,
  maskGeminiApiKey,
  setStoredAiApiKey,
  setStoredAiModel,
  setStoredAiProvider,
  setStoredGeminiApiKey,
  setStoredGeminiModel,
} from './aiSettings';

describe('aiSettings storage utilities', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns empty key and default provider/model when nothing is stored', () => {
    expect(getStoredAiProvider()).toBe(DEFAULT_AI_PROVIDER);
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

  it('stores isolated API keys and validated models per provider (OpenAI, Groq, OpenRouter)', () => {
    setStoredAiProvider('groq');
    expect(window.localStorage.getItem(AI_PROVIDER_STORAGE_KEY)).toBe('groq');
    expect(getStoredAiProvider()).toBe('groq');
    expect(getStoredAiModel('groq')).toBe('llama-3.3-70b-versatile');

    setStoredAiApiKey('gsk_TestGroqKey1234567890123456', 'groq');
    setStoredAiModel('llama-3.1-8b-instant', 'groq');
    expect(window.localStorage.getItem(AI_API_KEY_STORAGE_KEYS.groq)).toBe(
      'gsk_TestGroqKey1234567890123456',
    );
    expect(window.localStorage.getItem(AI_MODEL_STORAGE_KEYS.groq)).toBe('llama-3.1-8b-instant');
    expect(hasStoredAiApiKey('groq')).toBe(true);
    expect(hasStoredAiApiKey('openai')).toBe(false);

    // Rejects mismatched model for provider
    setStoredAiModel('gemini-2.5-flash', 'groq');
    expect(getStoredAiModel('groq')).toBe('llama-3.1-8b-instant');

    // OpenRouter defaults and clearing
    setStoredAiProvider('openrouter');
    expect(getStoredAiModel('openrouter')).toBe('openrouter/free');
    setStoredAiApiKey('sk-or-v1-testkey1234567890123456', 'openrouter');
    expect(getStoredAiApiKey('openrouter')).toBe('sk-or-v1-testkey1234567890123456');
    clearStoredAiApiKey('openrouter');
    expect(getStoredAiApiKey('openrouter')).toBe('');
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

  it('validates likely AI API key format and masks keys safely', () => {
    expect(isLikelyValidGeminiApiKey('')).toBe(false);
    expect(isLikelyValidGeminiApiKey('short-key')).toBe(false);
    expect(isLikelyValidGeminiApiKey('AIzaSyHas Space Inside 1234567890')).toBe(false);
    expect(isLikelyValidGeminiApiKey('AIzaSyValidLookingKey1234567890')).toBe(true);
    expect(isLikelyValidGeminiApiKey('gsk_ValidGroqKey12345678901234')).toBe(true);

    expect(maskGeminiApiKey('AIzaSyValidLookingKey1234567890')).toBe('AIza••••7890');
    expect(maskGeminiApiKey('short')).toBe('••••');
    expect(maskGeminiApiKey('')).toBe('');
  });
});
