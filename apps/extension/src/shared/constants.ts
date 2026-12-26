import type { AiModel, AiProvider, ExtensionSettings, GeminiModel } from './types';

export const EXTENSION_VERSION = '1.1.0';
export const DEFAULT_API_BASE_URL = 'https://lexinote-9dk0.onrender.com/api/v1/client';
export const DEFAULT_WEB_APP_URL = 'https://lexi-note.vercel.app';
export const DUE_ALARM_NAME = 'lexinote-sync-due-badge';
export const DUE_ALARM_PERIOD_MINUTES = 90;
export const SAVED_WORDS_SYNC_TTL_MS = 6 * 60 * 60 * 1000;
export const MAX_CACHED_SAVED_WORDS = 600;

export const GEMINI_MODELS: readonly { value: GeminiModel; label: string }[] = [
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite' },
  { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
] as const;

export const AI_PROVIDER_OPTIONS: readonly { value: AiProvider; label: string }[] = [
  { value: 'gemini', label: 'Google Gemini (Free tier)' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'groq', label: 'Groq (Free tier)' },
  { value: 'openrouter', label: 'OpenRouter (Free & Paid)' },
] as const;

export const AI_MODELS_BY_PROVIDER: Record<
  AiProvider,
  readonly { value: AiModel; label: string }[]
> = {
  gemini: GEMINI_MODELS,
  openai: [
    { value: 'gpt-4o-mini', label: 'GPT-4o mini' },
    { value: 'gpt-4.1-mini', label: 'GPT-4.1 mini' },
    { value: 'gpt-4.1-nano', label: 'GPT-4.1 nano' },
  ],
  groq: [
    { value: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile' },
    { value: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant' },
    { value: 'qwen/qwen3-32b', label: 'Qwen 3 32B' },
  ],
  openrouter: [
    { value: 'openrouter/free', label: 'OpenRouter Free Router' },
    { value: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (Free)' },
    { value: 'google/gemini-2.0-flash-exp:free', label: 'Gemini 2.0 Flash Exp (Free)' },
    { value: 'openai/gpt-4o-mini', label: 'GPT-4o mini (OpenRouter)' },
  ],
};

export const DEFAULT_MODEL_BY_PROVIDER: Record<AiProvider, AiModel> = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  groq: 'llama-3.3-70b-versatile',
  openrouter: 'openrouter/free',
};

export const AI_PROVIDER_BADGE_LABELS: Record<AiProvider, string> = {
  gemini: 'Gemini AI',
  openai: 'OpenAI',
  groq: 'Groq AI',
  openrouter: 'OpenRouter',
};

export const AI_PROVIDER_KEY_PLACEHOLDERS: Record<AiProvider, string> = {
  gemini: 'AIza...',
  openai: 'sk-...',
  groq: 'gsk_...',
  openrouter: 'sk-or-...',
};

export const WORD_TYPES = [
  'noun',
  'verb',
  'adj',
  'adv',
  'phrasal_verb',
  'noun_phrase',
  'verb_phrase',
  'idiom',
  'other',
] as const;

export const STORAGE_KEYS = {
  AUTH: 'lexinote_ext_auth',
  SETTINGS: 'lexinote_ext_settings',
  DUE_COUNT: 'lexinote_ext_due_count',
  LAST_DUE_SYNC: 'lexinote_ext_last_due_sync',
  PENDING_QUEUE: 'lexinote_ext_pending_queue',
  SAVED_WORDS: 'lexinote_ext_saved_words',
  LAST_WORDS_SYNC: 'lexinote_ext_last_words_sync',
} as const;

export const DEFAULT_SETTINGS: ExtensionSettings = {
  apiBaseUrl: DEFAULT_API_BASE_URL,
  webAppUrl: DEFAULT_WEB_APP_URL,
  aiProvider: 'gemini',
  aiApiKey: '',
  aiModel: 'gemini-2.5-flash',
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  locale: 'en',
  darkTheme: false,
  quickWidgetEnabled: true,
  highlightSavedWords: false,
};

export const WEB_BRIDGE_EVENTS = {
  SYNC_REQUEST: 'LEXINOTE_EXTENSION_SYNC_REQUEST',
  SYNC_RESPONSE: 'LEXINOTE_EXTENSION_SYNC_RESPONSE',
  PING: 'LEXINOTE_EXTENSION_PING',
  PONG: 'LEXINOTE_EXTENSION_PONG',
} as const;
