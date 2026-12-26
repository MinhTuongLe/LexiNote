import type { AiModel, AiProvider, GeminiModel } from '../types';

export const AI_PROVIDER_STORAGE_KEY = 'lexinote_ai_provider';
export const DEFAULT_AI_PROVIDER: AiProvider = 'gemini';

// Keep legacy Gemini storage keys so existing users keep their saved key & model seamlessly.
export const GEMINI_API_KEY_STORAGE_KEY = 'lexinote_gemini_api_key';
export const GEMINI_MODEL_STORAGE_KEY = 'lexinote_gemini_model';
export const DEFAULT_GEMINI_MODEL: GeminiModel = 'gemini-2.5-flash';
export const GOOGLE_AI_STUDIO_URL = 'https://aistudio.google.com/apikey';

export const AI_API_KEY_STORAGE_KEYS: Record<AiProvider, string> = {
  gemini: GEMINI_API_KEY_STORAGE_KEY,
  openai: 'lexinote_openai_api_key',
  groq: 'lexinote_groq_api_key',
  openrouter: 'lexinote_openrouter_api_key',
};

export const AI_MODEL_STORAGE_KEYS: Record<AiProvider, string> = {
  gemini: GEMINI_MODEL_STORAGE_KEY,
  openai: 'lexinote_openai_model',
  groq: 'lexinote_groq_model',
  openrouter: 'lexinote_openrouter_model',
};

export interface AiModelOption<T extends AiModel = AiModel> {
  value: T;
  labelKey: string;
  defaultLabel: string;
}

export type GeminiModelOption = AiModelOption<GeminiModel>;

export interface AiProviderConfig {
  id: AiProvider;
  labelKey: string;
  defaultLabel: string;
  badgeLabel: string;
  keyPlaceholder: string;
  keyUrl: string;
  keyLinkLabelKey: string;
  defaultKeyLinkLabel: string;
  defaultModel: AiModel;
  models: readonly AiModelOption[];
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

export const AI_PROVIDERS: readonly AiProviderConfig[] = [
  {
    id: 'gemini',
    labelKey: 'settings.ai_provider_gemini',
    defaultLabel: 'Google Gemini (Free tier)',
    badgeLabel: 'Gemini AI',
    keyPlaceholder: 'AIza...',
    keyUrl: GOOGLE_AI_STUDIO_URL,
    keyLinkLabelKey: 'settings.ai_get_key_link_gemini',
    defaultKeyLinkLabel: 'Get a free API key from Google AI Studio',
    defaultModel: 'gemini-2.5-flash',
    models: GEMINI_MODELS,
  },
  {
    id: 'openai',
    labelKey: 'settings.ai_provider_openai',
    defaultLabel: 'OpenAI',
    badgeLabel: 'OpenAI',
    keyPlaceholder: 'sk-...',
    keyUrl: 'https://platform.openai.com/api-keys',
    keyLinkLabelKey: 'settings.ai_get_key_link_openai',
    defaultKeyLinkLabel: 'Get an API key from OpenAI Platform',
    defaultModel: 'gpt-4o-mini',
    models: [
      {
        value: 'gpt-4o-mini',
        labelKey: 'settings.ai_model_gpt4o_mini',
        defaultLabel: 'GPT-4o mini (Balanced)',
      },
      {
        value: 'gpt-4.1-mini',
        labelKey: 'settings.ai_model_gpt41_mini',
        defaultLabel: 'GPT-4.1 mini',
      },
      {
        value: 'gpt-4.1-nano',
        labelKey: 'settings.ai_model_gpt41_nano',
        defaultLabel: 'GPT-4.1 nano (Fast & Low Cost)',
      },
    ],
  },
  {
    id: 'groq',
    labelKey: 'settings.ai_provider_groq',
    defaultLabel: 'Groq (Free tier)',
    badgeLabel: 'Groq AI',
    keyPlaceholder: 'gsk_...',
    keyUrl: 'https://console.groq.com/keys',
    keyLinkLabelKey: 'settings.ai_get_key_link_groq',
    defaultKeyLinkLabel: 'Get a free API key from Groq Console',
    defaultModel: 'llama-3.3-70b-versatile',
    models: [
      {
        value: 'llama-3.3-70b-versatile',
        labelKey: 'settings.ai_model_llama33_70b',
        defaultLabel: 'Llama 3.3 70B Versatile (Recommended)',
      },
      {
        value: 'llama-3.1-8b-instant',
        labelKey: 'settings.ai_model_llama31_8b',
        defaultLabel: 'Llama 3.1 8B Instant (Ultra Fast)',
      },
      {
        value: 'qwen/qwen3-32b',
        labelKey: 'settings.ai_model_qwen3_32b',
        defaultLabel: 'Qwen 3 32B',
      },
    ],
  },
  {
    id: 'openrouter',
    labelKey: 'settings.ai_provider_openrouter',
    defaultLabel: 'OpenRouter (Free & Paid)',
    badgeLabel: 'OpenRouter',
    keyPlaceholder: 'sk-or-...',
    keyUrl: 'https://openrouter.ai/keys',
    keyLinkLabelKey: 'settings.ai_get_key_link_openrouter',
    defaultKeyLinkLabel: 'Get an API key from OpenRouter',
    defaultModel: 'openrouter/free',
    models: [
      {
        value: 'openrouter/free',
        labelKey: 'settings.ai_model_or_free',
        defaultLabel: 'OpenRouter Free Router (Auto Free)',
      },
      {
        value: 'meta-llama/llama-3.3-70b-instruct:free',
        labelKey: 'settings.ai_model_or_llama33_free',
        defaultLabel: 'Llama 3.3 70B Instruct (Free)',
      },
      {
        value: 'google/gemini-2.0-flash-exp:free',
        labelKey: 'settings.ai_model_or_gemini_free',
        defaultLabel: 'Gemini 2.0 Flash Exp (Free)',
      },
      {
        value: 'openai/gpt-4o-mini',
        labelKey: 'settings.ai_model_or_gpt4o_mini',
        defaultLabel: 'OpenAI GPT-4o mini (via OpenRouter)',
      },
    ],
  },
] as const;

export const AI_PROVIDER_MAP: Record<AiProvider, AiProviderConfig> = {
  gemini: AI_PROVIDERS[0],
  openai: AI_PROVIDERS[1],
  groq: AI_PROVIDERS[2],
  openrouter: AI_PROVIDERS[3],
};

const ALLOWED_PROVIDER_SET = new Set<string>(AI_PROVIDERS.map((p) => p.id));
const ALLOWED_GEMINI_MODEL_SET = new Set<string>(GEMINI_MODELS.map((m) => m.value));

export function isAiProvider(value: string): value is AiProvider {
  return ALLOWED_PROVIDER_SET.has(value);
}

export function getAiProviderConfig(provider: AiProvider): AiProviderConfig {
  return AI_PROVIDER_MAP[provider] || AI_PROVIDER_MAP.gemini;
}

export function getAiProviderBadgeLabel(provider: AiProvider): string {
  return getAiProviderConfig(provider).badgeLabel;
}

export function isModelValidForProvider(provider: AiProvider, value: string): value is AiModel {
  return getAiProviderConfig(provider).models.some((m) => m.value === value);
}

export function isGeminiModel(value: string): value is GeminiModel {
  return ALLOWED_GEMINI_MODEL_SET.has(value);
}

export function getStoredAiProvider(): AiProvider {
  try {
    const raw = (window.localStorage.getItem(AI_PROVIDER_STORAGE_KEY) || '').trim();
    return isAiProvider(raw) ? raw : DEFAULT_AI_PROVIDER;
  } catch {
    return DEFAULT_AI_PROVIDER;
  }
}

export function setStoredAiProvider(provider: AiProvider): void {
  if (!isAiProvider(provider)) return;
  try {
    window.localStorage.setItem(AI_PROVIDER_STORAGE_KEY, provider);
  } catch {
    // Ignore storage errors gracefully.
  }
}

export function getStoredAiApiKey(provider?: AiProvider): string {
  const target = provider ?? getStoredAiProvider();
  try {
    return (window.localStorage.getItem(AI_API_KEY_STORAGE_KEYS[target]) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredAiApiKey(apiKey: string, provider?: AiProvider): void {
  const target = provider ?? getStoredAiProvider();
  const trimmed = apiKey.trim();
  const storageKey = AI_API_KEY_STORAGE_KEYS[target];
  try {
    if (!trimmed) {
      window.localStorage.removeItem(storageKey);
      return;
    }
    window.localStorage.setItem(storageKey, trimmed);
  } catch {
    // Ignore storage quota / privacy mode errors gracefully.
  }
}

export function clearStoredAiApiKey(provider?: AiProvider): void {
  const target = provider ?? getStoredAiProvider();
  try {
    window.localStorage.removeItem(AI_API_KEY_STORAGE_KEYS[target]);
  } catch {
    // Ignore storage errors gracefully.
  }
}

export function hasStoredAiApiKey(provider?: AiProvider): boolean {
  return getStoredAiApiKey(provider).length > 0;
}

export function getStoredAiModel(provider?: AiProvider): AiModel {
  const target = provider ?? getStoredAiProvider();
  const config = getAiProviderConfig(target);
  try {
    const raw = (window.localStorage.getItem(AI_MODEL_STORAGE_KEYS[target]) || '').trim();
    return isModelValidForProvider(target, raw) ? raw : config.defaultModel;
  } catch {
    return config.defaultModel;
  }
}

export function setStoredAiModel(model: AiModel, provider?: AiProvider): void {
  const target = provider ?? getStoredAiProvider();
  if (!isModelValidForProvider(target, model)) return;
  try {
    window.localStorage.setItem(AI_MODEL_STORAGE_KEYS[target], model);
  } catch {
    // Ignore storage errors gracefully.
  }
}

export function isLikelyValidAiApiKey(apiKey: string): boolean {
  const trimmed = apiKey.trim();
  if (trimmed.length < 20) return false;
  return !/\s/.test(trimmed);
}

export function maskAiApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 10) return '••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

// Backward-compatible Gemini helpers
export function getStoredGeminiApiKey(): string {
  return getStoredAiApiKey('gemini');
}

export function setStoredGeminiApiKey(apiKey: string): void {
  setStoredAiApiKey(apiKey, 'gemini');
}

export function clearStoredGeminiApiKey(): void {
  clearStoredAiApiKey('gemini');
}

export function hasStoredGeminiApiKey(): boolean {
  return hasStoredAiApiKey('gemini');
}

export function getStoredGeminiModel(): GeminiModel {
  return getStoredAiModel('gemini') as GeminiModel;
}

export function setStoredGeminiModel(model: GeminiModel): void {
  setStoredAiModel(model, 'gemini');
}

export const isLikelyValidGeminiApiKey = isLikelyValidAiApiKey;
export const maskGeminiApiKey = maskAiApiKey;
