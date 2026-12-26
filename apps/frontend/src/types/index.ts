export interface Word {
  id: number;
  word: string;
  meaningVi: string;
  example?: string;
  type: 'noun' | 'verb' | 'adj' | 'adv' | 'phrasal_verb' | 'idiom' | 'phrase' | 'noun_phrase' | 'verb_phrase' | 'other' | string;
  phonetic?: string;
  audioUrl?: string;
  createdAt: number;
  relations?: WordRelation[];
  reviews?: Review[];
}

export interface CustomWordType {
  value: string;
  label: string;
}

export interface UserProfile {
  bio?: string;
  phone?: string;
  location?: string;
  timezone?: string;
}

export interface UserPreferences {
  darkTheme?: boolean;
  soundEnabled?: boolean;
  flashcardFront?: 'en' | 'vi';
  hasSeenGuide?: boolean;
}

export interface UserSettings {
  preferences?: UserPreferences;
  wordTypes?: {
    system?: string[];
    custom?: CustomWordType[];
  };
  audio?: {
    autoSpeak?: boolean;
    voiceLang?: string;
    rate?: number;
    pitch?: number;
  };
  learning?: {
    monthlyGoalDays?: number;
  };
  notifications?: NotificationSettings;
  profile?: UserProfile;
  language?: string;
}

export interface NotificationSettings {
  pushEnabled?: boolean;
  studyReminderEnabled?: boolean;
  streakWarningEnabled?: boolean;
  achievementEnabled?: boolean;
  reminderHour?: number;
  timezone?: string;
}

export type NotificationType =
  | 'STUDY_REMINDER'
  | 'STREAK_WARNING'
  | 'ACHIEVEMENT'
  | 'SYSTEM';

export interface NotificationItem {
  id: number;
  type: NotificationType;
  title: string;
  body: string;
  actionUrl?: string | null;
  metadata?: Record<string, unknown> | null;
  isRead: boolean;
  readAt?: number | null;
  createdAt: number;
}

export interface NotificationsListResponse {
  data: NotificationItem[];
  unreadCount: number;
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface PushConfigResponse {
  configured: boolean;
  publicKey: string | null;
}

export interface PushSubscriptionItem {
  id: number;
  endpoint: string;
  endpointHost: string;
  deviceLabel: string;
  lastUsedAt?: number | null;
  createdAt: number;
}

export interface SendTestNotificationResponse {
  notification: NotificationItem;
  push: {
    configured: boolean;
    attempted: number;
    delivered: number;
    removedStale: number;
  };
}

export type UpdateSettingsPayload = Partial<Omit<UserSettings, 'wordTypes' | 'preferences' | 'profile'>> & {
  darkTheme?: boolean;
  soundEnabled?: boolean;
  flashcardFront?: 'en' | 'vi';
  hasSeenGuide?: boolean;
  wordTypes?: UserSettings['wordTypes'] | CustomWordType[];
};

export interface ImportedWord {
  word: string;
  meaningVi: string;
  example?: string;
  type: string;
  phonetic?: string;
  audioUrl?: string;
}

export interface SettingsData {
  preferences?: UserPreferences;
  wordTypes?: {
    system: string[];
    custom: CustomWordType[];
  };
  learning?: {
    monthlyGoalDays: number;
  };
  notifications?: Required<NotificationSettings>;
  audio?: NonNullable<UserSettings['audio']>;
  profile?: UserProfile;
  language?: string;
}

export interface WordRelation {
  id: number;
  type: 'synonym' | 'antonym';
  value: string;
  word: number;
}

export interface Review {
  id: number;
  lastReviewed?: number;
  nextReview: number;
  interval: number;
  easeFactor: number;
  correctCount: number;
  wrongCount: number;
  word: number | Word;
}

export interface CreateWordDTO {
  word: string;
  meaningVi: string;
  example?: string;
  type: string;
  synonyms?: string[];
  antonyms?: string[];
  phonetic?: string;
  audioUrl?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface StudyStats {
  streak: number;
  weeklyActivity: { date: string; count: number }[];
  totalReviewed: number;
  masteredCount: number;
  learningCount: number;
  newCount: number;
  typesBreakdown: TypeBreakdown[];
  averageEaseFactor: number;
  accuracy: number;
  totalTimeSpentMinutes: number;
  weakestWords: {
    wordId?: number;
    word: string;
    meaning: string;
    wrongCount: number;
    correctCount?: number;
    easeFactor?: number;
  }[];
  totalWords?: number;
  totalSessions?: number;
  masteryBreakdown?: { mastered: number; learning: number; new: number };
  accuracyChange?: number | null;
  previousAccuracy?: number | null;
  accuracyByDay?: { date: string; accuracy: number }[];
  nextMilestone?: number;
  monthlyGoalDays?: number;
  monthlyStudiedDays?: number;
  peerlessEligible?: boolean;
}

export interface TypeBreakdown {
  type: string;
  total: number;
  mastered: number;
  learning: number;
  new: number;
}

export interface DashboardStats {
  totalWords: number;
  dueReviewsCount: number;
  recentWords: (Word & { progress: number })[];
  streak: number;
  weeklyActivity: { date: string; count: number }[];
  accuracy: number;
  totalTimeSpentMinutes: number;
}

export interface LeaderboardEntry {
  rank: number;
  user: {
    id: number;
    fullName: string;
    avatar?: string | null;
  };
  bestScore: number;
  bestTimeSeconds: number;
}

export const GAME_TYPES = ['MATCH_GAME'] as const;
export type GameType = (typeof GAME_TYPES)[number];

export interface LeaderboardQuery {
  gameType?: GameType;
  limit?: number;
}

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

export type AiExtractSource = AiProvider | 'heuristic';
export type AiExtractKeySource = 'user' | 'server' | 'none';
export type AiExtractFallbackReason =
  | 'invalid_key'
  | 'rate_limited'
  | 'provider_error'
  | 'empty_response';

export interface AiExtractedWord {
  word: string;
  meaningVi: string;
  type: string;
  phonetic: string;
  example: string;
  context: string;
}

export interface AiExtractResponse {
  success: boolean;
  source?: AiExtractSource;
  provider?: AiProvider;
  keySource?: AiExtractKeySource;
  model?: string;
  fallbackReason?: AiExtractFallbackReason;
  words: AiExtractedWord[];
}

export type AiConnectionFailureReason =
  | 'missing_key'
  | 'invalid_key'
  | 'rate_limited'
  | 'provider_error';

export interface TestAiKeyResponse {
  ok: boolean;
  provider: AiProvider;
  model: string;
  latencyMs: number;
  reason?: AiConnectionFailureReason;
}

export interface AiLookupEntry {
  word: string;
  meaningVi: string;
  type: string;
  phonetic: string;
  example: string;
  definitionEn: string;
  synonyms: string[];
  antonyms: string[];
}

export interface AiLookupResponse {
  ok: boolean;
  source?: AiProvider;
  keySource: AiExtractKeySource;
  model?: string;
  reason?: AiConnectionFailureReason | 'empty_response';
  entry?: AiLookupEntry;
}

export interface VocabularyDeckSummary {
  id: number;
  title: string;
  description?: string | null;
  category: string;
  level?: string | null;
  coverImage?: string | null;
  wordCount: number;
  isCurated: boolean;
}

export interface VocabularyDeck extends Omit<VocabularyDeckSummary, 'wordCount'> {
  words: Array<Omit<AiExtractedWord, 'context'> & { audioUrl?: string | null }>;
}
