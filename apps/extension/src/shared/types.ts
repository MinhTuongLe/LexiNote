export type AiProvider = 'gemini' | 'openai' | 'groq' | 'openrouter';

export type GeminiModel =
  | 'gemini-2.5-flash'
  | 'gemini-2.5-flash-lite'
  | 'gemini-2.0-flash';

export type OpenAiModel = 'gpt-4o-mini' | 'gpt-4.1-mini' | 'gpt-4.1-nano';

export type GroqModel =
  | 'llama-3.3-70b-versatile'
  | 'llama-3.1-8b-instant'
  | 'qwen/qwen3-32b';

export type OpenRouterModel =
  | 'openrouter/free'
  | 'meta-llama/llama-3.3-70b-instruct:free'
  | 'google/gemini-2.0-flash-exp:free'
  | 'openai/gpt-4o-mini';

export type AiModel = GeminiModel | OpenAiModel | GroqModel | OpenRouterModel;

export type ExtensionLocale = 'en' | 'vi';

export interface ExtensionUser {
  id: number;
  email: string;
  fullName: string;
  avatar?: string;
}

export interface ExtensionAuthState {
  token: string;
  refreshToken?: string;
  user: ExtensionUser;
}

export interface ExtensionSettings {
  apiBaseUrl: string;
  webAppUrl: string;
  aiProvider: AiProvider;
  aiApiKey: string;
  aiModel: AiModel;
  geminiApiKey: string;
  geminiModel: GeminiModel;
  locale: ExtensionLocale;
  darkTheme: boolean;
  quickWidgetEnabled: boolean;
  highlightSavedWords: boolean;
}

export interface SavedWordGloss {
  id?: number;
  word: string;
  meaningVi: string;
  phonetic?: string;
  type?: string;
  example?: string;
}

export interface CreateWordPayload {
  word: string;
  meaningVi: string;
  example?: string;
  type: string;
  phonetic?: string;
  audioUrl?: string;
}

export interface PendingWordItem extends CreateWordPayload {
  queuedAt: number;
}

export interface LookupResult {
  word: string;
  phonetic: string;
  type: string;
  audioUrl: string;
  definitionEn: string;
  meaningViSuggestion: string;
  sourceLabel?: string;
}

export interface AiLookupResult {
  ok: boolean;
  source?: AiProvider;
  keySource?: 'user' | 'server' | 'none';
  model?: string;
  entry?: {
    word: string;
    meaningVi: string;
    type: string;
    phonetic: string;
    example: string;
    definitionEn: string;
    synonyms: string[];
    antonyms: string[];
  };
}

export interface AiExtractedWord {
  word: string;
  meaningVi: string;
  type: string;
  phonetic: string;
  example: string;
  context: string;
}

export interface AiExtractResult {
  success: boolean;
  source?: AiProvider | 'heuristic';
  provider?: AiProvider;
  keySource?: 'user' | 'server' | 'none';
  model?: string;
  fallbackReason?: string;
  words: AiExtractedWord[];
}

export interface DueReviewItem {
  id: number;
  interval: number;
  easeFactor: number;
  word: {
    id: number;
    word: string;
    meaningVi: string;
    phonetic?: string;
    type?: string;
    example?: string;
  };
}

export interface ExtensionStateSnapshot {
  auth: ExtensionAuthState | null;
  settings: ExtensionSettings;
  dueCount: number;
  lastDueSyncAt: number | null;
  pendingQueueCount: number;
  savedWordsCount: number;
}

export type ExtensionMessage =
  | { type: 'GET_STATE' }
  | { type: 'LOGIN'; email: string; password: string }
  | { type: 'LOGOUT' }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<ExtensionSettings> }
  | {
      type: 'SYNC_FROM_WEB';
      payload: {
        token: string;
        refreshToken?: string;
        user: ExtensionUser;
        aiProvider?: AiProvider;
        aiApiKey?: string;
        aiModel?: AiModel;
        geminiApiKey?: string;
        geminiModel?: GeminiModel;
        apiBaseUrl?: string;
        webAppUrl?: string;
        locale?: ExtensionLocale;
        darkTheme?: boolean;
      };
    }
  | { type: 'LOOKUP_WORD'; word: string; contextSentence?: string }
  | { type: 'SAVE_WORD'; payload: CreateWordPayload }
  | { type: 'IMPORT_WORDS'; words: CreateWordPayload[] }
  | { type: 'AI_EXTRACT'; text: string; maxWords?: number }
  | { type: 'GET_DUE_REVIEWS'; forceRefresh?: boolean }
  | { type: 'SUBMIT_REVIEW'; reviewId: number; quality: number }
  | { type: 'FLUSH_QUEUE' }
  | { type: 'GET_SAVED_WORDS'; forceRefresh?: boolean };
