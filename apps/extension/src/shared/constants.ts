import type { ExtensionSettings, GeminiModel } from './types';

export const EXTENSION_VERSION = '1.0.0';
export const DEFAULT_API_BASE_URL = 'https://lexinote-9dk0.onrender.com/api/v1/client';
export const DEFAULT_WEB_APP_URL = 'https://lexi-note.vercel.app';
export const DUE_ALARM_NAME = 'lexinote-sync-due-badge';
export const DUE_ALARM_PERIOD_MINUTES = 90;

export const GEMINI_MODELS: readonly { value: GeminiModel; label: string }[] = [
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite' },
  { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
] as const;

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
} as const;

export const DEFAULT_SETTINGS: ExtensionSettings = {
  apiBaseUrl: DEFAULT_API_BASE_URL,
  webAppUrl: DEFAULT_WEB_APP_URL,
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  locale: 'en',
  darkTheme: false,
  quickWidgetEnabled: true,
};

export const WEB_BRIDGE_EVENTS = {
  SYNC_REQUEST: 'LEXINOTE_EXTENSION_SYNC_REQUEST',
  SYNC_RESPONSE: 'LEXINOTE_EXTENSION_SYNC_RESPONSE',
  PING: 'LEXINOTE_EXTENSION_PING',
  PONG: 'LEXINOTE_EXTENSION_PONG',
} as const;
