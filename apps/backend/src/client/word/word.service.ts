import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import {
  Prisma,
  ModerationStatus,
  Review,
  Word,
  WordRelation,
} from '@prisma/client';
import { SettingsService } from '../settings/settings.service';
import { ReviewService } from '../review/review.service';
import type { CreateWordDto } from './dto/create-word.dto';
import type { UpdateWordDto } from './dto/update-word.dto';
import {
  DEFAULT_MODEL_BY_PROVIDER,
  type AiProvider,
} from './dto/ai-extract.dto';

type FormattableWord = Word & {
  relations?: WordRelation[];
  reviews?: Review[];
};

export interface ExtractedWordItem {
  word: string;
  meaningVi: string;
  type: string;
  phonetic: string;
  example: string;
  context: string;
}

export type AiExtractFallbackReason =
  'invalid_key' | 'rate_limited' | 'provider_error' | 'empty_response';

export interface ExtractVocabularyOptions {
  provider?: AiProvider;
  apiKey?: string;
  model?: string;
}

export interface ExtractVocabularyResult {
  success: true;
  source: AiProvider | 'heuristic';
  provider?: AiProvider;
  keySource: 'user' | 'server' | 'none';
  model?: string;
  fallbackReason?: AiExtractFallbackReason;
  words: ExtractedWordItem[];
}

export type AiConnectionFailureReason =
  'missing_key' | 'invalid_key' | 'rate_limited' | 'provider_error';

export interface TestAiConnectionResult {
  ok: boolean;
  provider: AiProvider;
  model: string;
  latencyMs: number;
  reason?: AiConnectionFailureReason;
}

export interface LookupWordWithAiOptions extends ExtractVocabularyOptions {
  contextSentence?: string;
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

export interface AiLookupResult {
  ok: boolean;
  source?: AiProvider;
  keySource: 'user' | 'server' | 'none';
  model?: string;
  reason?: AiConnectionFailureReason | 'empty_response';
  entry?: AiLookupEntry;
}

class AiProviderApiError extends Error {
  constructor(
    message: string,
    public readonly reason: AiExtractFallbackReason,
  ) {
    super(message);
    this.name = 'AiProviderApiError';
  }
}

const OPENAI_COMPATIBLE_ENDPOINTS: Record<
  Exclude<AiProvider, 'gemini'>,
  string
> = {
  openai: 'https://api.openai.com/v1/chat/completions',
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
};

@Injectable()
export class WordService {
  private readonly logger = new Logger(WordService.name);

  constructor(
    private prisma: PrismaService,
    private settingsService: SettingsService,
    private reviewService: ReviewService,
    @Optional() private configService?: ConfigService,
  ) {}

  async extractVocabulary(
    text: string,
    maxWords = 10,
    options?: ExtractVocabularyOptions,
  ): Promise<ExtractVocabularyResult> {
    const safeMax = Math.max(1, Math.min(30, Math.floor(maxWords || 10)));
    const requestedProvider: AiProvider = options?.provider || 'gemini';
    const userApiKey = (options?.apiKey || '').trim();
    const serverApiKey = (
      this.configService?.get<string>('GEMINI_API_KEY') ||
      process.env.GEMINI_API_KEY ||
      ''
    ).trim();
    const serverDefaultGeminiModel = (
      this.configService?.get<string>('GEMINI_MODEL') ||
      process.env.GEMINI_MODEL ||
      DEFAULT_MODEL_BY_PROVIDER.gemini
    ).trim();
    const defaultModelForProvider =
      requestedProvider === 'gemini'
        ? serverDefaultGeminiModel
        : DEFAULT_MODEL_BY_PROVIDER[requestedProvider];
    const requestedModel =
      (options?.model || '').trim() || defaultModelForProvider;

    const attempts: Array<{
      provider: AiProvider;
      apiKey: string;
      keySource: 'user' | 'server';
      model: string;
    }> = [];

    if (userApiKey) {
      attempts.push({
        provider: requestedProvider,
        apiKey: userApiKey,
        keySource: 'user',
        model: requestedModel,
      });
    }
    if (
      serverApiKey &&
      (requestedProvider !== 'gemini' || serverApiKey !== userApiKey)
    ) {
      attempts.push({
        provider: 'gemini',
        apiKey: serverApiKey,
        keySource: 'server',
        model:
          requestedProvider === 'gemini'
            ? requestedModel
            : serverDefaultGeminiModel,
      });
    }

    let lastFallbackReason: AiExtractFallbackReason | undefined;

    for (const attempt of attempts) {
      try {
        const aiWords =
          attempt.provider === 'gemini'
            ? await this.extractWithGemini(
                text,
                safeMax,
                attempt.apiKey,
                attempt.model,
              )
            : await this.extractWithOpenAiCompatible(
                attempt.provider,
                text,
                safeMax,
                attempt.apiKey,
                attempt.model,
              );
        if (aiWords.length > 0) {
          return {
            success: true,
            source: attempt.provider,
            provider: attempt.provider,
            keySource: attempt.keySource,
            model: attempt.model,
            words: aiWords,
          };
        }
        lastFallbackReason = 'empty_response';
      } catch (error) {
        const reason: AiExtractFallbackReason =
          error instanceof AiProviderApiError ? error.reason : 'provider_error';
        lastFallbackReason = reason;
        const safeMessage = this.sanitizeSensitiveErrorMessage(
          error instanceof Error ? error.message : String(error),
          attempt.apiKey,
        );
        this.logger.warn(
          `AI vocabulary extraction (provider=${attempt.provider}, ${attempt.keySource} key, model=${attempt.model}) failed (${reason}); trying fallback: ${safeMessage}`,
        );
      }
    }

    return {
      success: true,
      source: 'heuristic',
      keySource: 'none',
      ...(lastFallbackReason ? { fallbackReason: lastFallbackReason } : {}),
      words: this.extractVocabularyHeuristic(text, safeMax),
    };
  }

  async testAiConnection(
    options?: ExtractVocabularyOptions,
  ): Promise<TestAiConnectionResult> {
    const provider: AiProvider = options?.provider || 'gemini';
    const model =
      (options?.model || '').trim() || DEFAULT_MODEL_BY_PROVIDER[provider];
    const apiKey = (options?.apiKey || '').trim();

    if (!apiKey) {
      return {
        ok: false,
        provider,
        model,
        latencyMs: 0,
        reason: 'missing_key',
      };
    }

    const startedAt = Date.now();
    try {
      let response: Response;
      if (provider === 'gemini') {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
        response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Reply with OK' }] }],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 4,
            },
          }),
          signal: AbortSignal.timeout(10_000),
        });
      } else {
        const endpoint = OPENAI_COMPATIBLE_ENDPOINTS[provider];
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        };
        if (provider === 'openrouter') {
          headers['HTTP-Referer'] = 'https://lexi-note.vercel.app';
          headers['X-Title'] = 'LexiNote';
        }
        response = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model,
            temperature: 0,
            max_tokens: 4,
            messages: [{ role: 'user', content: 'Reply with OK' }],
          }),
          signal: AbortSignal.timeout(10_000),
        });
      }

      const latencyMs = Math.max(1, Date.now() - startedAt);
      if (!response.ok) {
        return {
          ok: false,
          provider,
          model,
          latencyMs,
          reason: this.mapProviderHttpStatus(response.status),
        };
      }

      return {
        ok: true,
        provider,
        model,
        latencyMs,
      };
    } catch (error) {
      const latencyMs = Math.max(1, Date.now() - startedAt);
      const safeMessage = this.sanitizeSensitiveErrorMessage(
        error instanceof Error ? error.message : String(error),
        apiKey,
      );
      this.logger.warn(
        `AI key connectivity test failed (provider=${provider}, model=${model}): ${safeMessage}`,
      );
      return {
        ok: false,
        provider,
        model,
        latencyMs,
        reason: 'provider_error',
      };
    }
  }

  async lookupWordWithAi(
    rawWord: string,
    options?: LookupWordWithAiOptions,
  ): Promise<AiLookupResult> {
    const cleanWord = (rawWord || '').trim();
    if (!cleanWord) {
      return { ok: false, keySource: 'none', reason: 'empty_response' };
    }

    const requestedProvider: AiProvider = options?.provider || 'gemini';
    const userApiKey = (options?.apiKey || '').trim();
    const serverApiKey = (
      this.configService?.get<string>('GEMINI_API_KEY') ||
      process.env.GEMINI_API_KEY ||
      ''
    ).trim();
    const serverDefaultGeminiModel = (
      this.configService?.get<string>('GEMINI_MODEL') ||
      process.env.GEMINI_MODEL ||
      DEFAULT_MODEL_BY_PROVIDER.gemini
    ).trim();
    const defaultModelForProvider =
      requestedProvider === 'gemini'
        ? serverDefaultGeminiModel
        : DEFAULT_MODEL_BY_PROVIDER[requestedProvider];
    const requestedModel =
      (options?.model || '').trim() || defaultModelForProvider;

    const attempts: Array<{
      provider: AiProvider;
      apiKey: string;
      keySource: 'user' | 'server';
      model: string;
    }> = [];

    if (userApiKey) {
      attempts.push({
        provider: requestedProvider,
        apiKey: userApiKey,
        keySource: 'user',
        model: requestedModel,
      });
    }
    if (
      serverApiKey &&
      (requestedProvider !== 'gemini' || serverApiKey !== userApiKey)
    ) {
      attempts.push({
        provider: 'gemini',
        apiKey: serverApiKey,
        keySource: 'server',
        model:
          requestedProvider === 'gemini'
            ? requestedModel
            : serverDefaultGeminiModel,
      });
    }

    if (attempts.length === 0) {
      return { ok: false, keySource: 'none', reason: 'missing_key' };
    }

    const contextLine = (options?.contextSentence || '').trim();
    const prompt = [
      `Provide an accurate, natural Vietnamese learner dictionary entry for the English word or phrase: "${cleanWord}".`,
      ...(contextLine
        ? [
            `Context sentence (tailor the Vietnamese meaning to this exact context): "${contextLine}"`,
          ]
        : []),
      'Return ONLY a single JSON object with exact fields:',
      '- word (string)',
      '- meaningVi (concise, natural Vietnamese meaning, no quotes around the whole string)',
      '- type (one of: noun, verb, adj, adv, phrasal_verb, noun_phrase, verb_phrase, idiom, other)',
      '- phonetic (IPA string such as /rɪˈzɪl.jəns/)',
      '- example (one clear, natural English example sentence)',
      '- definitionEn (one concise English definition)',
      '- synonyms (array of up to 4 English synonym strings)',
      '- antonyms (array of up to 4 English antonym strings)',
    ].join('\n');

    let lastReason: AiConnectionFailureReason | 'empty_response' =
      'provider_error';

    for (const attempt of attempts) {
      try {
        const rawText =
          attempt.provider === 'gemini'
            ? await this.callGeminiJson(prompt, attempt.apiKey, attempt.model)
            : await this.callOpenAiCompatibleJson(
                attempt.provider,
                prompt,
                attempt.apiKey,
                attempt.model,
              );
        const entry = this.parseAiLookupEntry(rawText, cleanWord, contextLine);
        if (entry) {
          return {
            ok: true,
            source: attempt.provider,
            keySource: attempt.keySource,
            model: attempt.model,
            entry,
          };
        }
        lastReason = 'empty_response';
      } catch (error) {
        lastReason =
          error instanceof AiProviderApiError ? error.reason : 'provider_error';
        const safeMessage = this.sanitizeSensitiveErrorMessage(
          error instanceof Error ? error.message : String(error),
          attempt.apiKey,
        );
        this.logger.warn(
          `AI word lookup (provider=${attempt.provider}, ${attempt.keySource} key, model=${attempt.model}) failed (${lastReason}): ${safeMessage}`,
        );
      }
    }

    return {
      ok: false,
      keySource: 'none',
      reason: lastReason,
    };
  }

  private async callGeminiJson(
    prompt: string,
    apiKey: string,
    model: string,
  ): Promise<string> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
      signal: AbortSignal.timeout(12_000),
    });

    if (!response.ok) {
      throw new AiProviderApiError(
        `Gemini API responded with HTTP ${response.status}`,
        this.mapProviderHttpStatus(response.status),
      );
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    return payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
  }

  private async callOpenAiCompatibleJson(
    provider: Exclude<AiProvider, 'gemini'>,
    prompt: string,
    apiKey: string,
    model: string,
  ): Promise<string> {
    const endpoint = OPENAI_COMPATIBLE_ENDPOINTS[provider];
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (provider === 'openrouter') {
      headers['HTTP-Referer'] = 'https://lexi-note.vercel.app';
      headers['X-Title'] = 'LexiNote';
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content:
              'You are a concise bilingual English-Vietnamese dictionary for learners. Reply with valid JSON only.',
          },
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(12_000),
    });

    if (!response.ok) {
      throw new AiProviderApiError(
        `${provider} API responded with HTTP ${response.status}`,
        this.mapProviderHttpStatus(response.status),
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{
        message?: {
          content?: string | Array<{ type?: string; text?: string }>;
        };
      }>;
    };
    const rawContent = payload.choices?.[0]?.message?.content;
    return typeof rawContent === 'string'
      ? rawContent.trim()
      : Array.isArray(rawContent)
        ? rawContent
            .map((part) => (typeof part?.text === 'string' ? part.text : ''))
            .join('\n')
            .trim()
        : '';
  }

  private parseAiLookupEntry(
    rawText: string,
    fallbackWord: string,
    fallbackExample: string,
  ): AiLookupEntry | null {
    if (!rawText) return null;
    const cleanedJson = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed: unknown = JSON.parse(cleanedJson);
    const record: Record<string, unknown> | null = Array.isArray(parsed)
      ? ((parsed[0] as Record<string, unknown>) ?? null)
      : parsed && typeof parsed === 'object'
        ? (parsed as Record<string, unknown>)
        : null;
    if (!record) return null;

    const meaningVi =
      typeof record.meaningVi === 'string' ? record.meaningVi.trim() : '';
    if (!meaningVi) return null;

    const word =
      typeof record.word === 'string' && record.word.trim()
        ? record.word.trim()
        : fallbackWord;
    const rawType =
      typeof record.type === 'string' && record.type.trim()
        ? record.type.trim()
        : this.inferWordType(word.toLowerCase());
    const phonetic =
      typeof record.phonetic === 'string' ? record.phonetic.trim() : '';
    const example =
      typeof record.example === 'string' && record.example.trim()
        ? record.example.trim()
        : fallbackExample;
    const definitionEn =
      typeof record.definitionEn === 'string' ? record.definitionEn.trim() : '';

    const cleanList = (val: unknown): string[] => {
      if (!Array.isArray(val)) return [];
      const seen = new Set<string>();
      const out: string[] = [];
      for (const item of val) {
        if (typeof item !== 'string') continue;
        const trimmed = item.trim();
        if (!trimmed) continue;
        const lower = trimmed.toLowerCase();
        if (seen.has(lower)) continue;
        seen.add(lower);
        out.push(trimmed);
        if (out.length >= 5) break;
      }
      return out;
    };

    return {
      word,
      meaningVi,
      type: this.normalizeWordTypeAlias(rawType),
      phonetic,
      example,
      definitionEn,
      synonyms: cleanList(record.synonyms),
      antonyms: cleanList(record.antonyms),
    };
  }

  private sanitizeSensitiveErrorMessage(
    message: string,
    secret?: string,
  ): string {
    if (!secret) return message;
    return message.split(secret).join('[REDACTED]');
  }

  private buildExtractionPrompt(text: string, maxWords: number): string {
    return [
      `Extract up to ${maxWords} useful English vocabulary words or phrases from the text below for a Vietnamese English learner.`,
      'Return ONLY a JSON array of objects with exact string fields: word, meaningVi, type, phonetic, example, context.',
      'Allowed values for type: noun, verb, adj, adv, phrasal_verb, noun_phrase, verb_phrase, idiom, other.',
      'Text:',
      text,
    ].join('\n');
  }

  private mapProviderHttpStatus(
    status: number,
  ): 'invalid_key' | 'rate_limited' | 'provider_error' {
    if (status === 400 || status === 401 || status === 403) {
      return 'invalid_key';
    }
    if (status === 429) {
      return 'rate_limited';
    }
    return 'provider_error';
  }

  private async extractWithGemini(
    text: string,
    maxWords: number,
    apiKey: string,
    model: string,
  ): Promise<ExtractedWordItem[]> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const prompt = this.buildExtractionPrompt(text, maxWords);

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      throw new AiProviderApiError(
        `Gemini API responded with HTTP ${response.status}`,
        this.mapProviderHttpStatus(response.status),
      );
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!rawText) {
      return [];
    }

    return this.parseExtractedWordsPayload(rawText, text, maxWords);
  }

  private async extractWithOpenAiCompatible(
    provider: Exclude<AiProvider, 'gemini'>,
    text: string,
    maxWords: number,
    apiKey: string,
    model: string,
  ): Promise<ExtractedWordItem[]> {
    const endpoint = OPENAI_COMPATIBLE_ENDPOINTS[provider];
    const prompt = this.buildExtractionPrompt(text, maxWords);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (provider === 'openrouter') {
      headers['HTTP-Referer'] = 'https://lexi-note.vercel.app';
      headers['X-Title'] = 'LexiNote';
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content:
              'You are an English vocabulary tutor for Vietnamese learners. Reply with valid JSON only (a JSON array or {"words": [...]}) with no markdown prose.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      throw new AiProviderApiError(
        `${provider} API responded with HTTP ${response.status}`,
        this.mapProviderHttpStatus(response.status),
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{
        message?: {
          content?: string | Array<{ type?: string; text?: string }>;
        };
      }>;
    };
    const rawContent = payload.choices?.[0]?.message?.content;
    const rawText =
      typeof rawContent === 'string'
        ? rawContent.trim()
        : Array.isArray(rawContent)
          ? rawContent
              .map((part) => (typeof part?.text === 'string' ? part.text : ''))
              .join('\n')
              .trim()
          : '';
    if (!rawText) {
      return [];
    }

    return this.parseExtractedWordsPayload(rawText, text, maxWords);
  }

  private parseExtractedWordsPayload(
    rawText: string,
    text: string,
    maxWords: number,
  ): ExtractedWordItem[] {
    const cleanedJson = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed: unknown = JSON.parse(cleanedJson);
    const list: unknown[] = Array.isArray(parsed)
      ? parsed
      : parsed &&
          typeof parsed === 'object' &&
          'words' in parsed &&
          Array.isArray(parsed.words)
        ? (parsed as { words: unknown[] }).words
        : [];

    const seen = new Set<string>();
    const results: ExtractedWordItem[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const record = item as Record<string, unknown>;
      const word = typeof record.word === 'string' ? record.word.trim() : '';
      const meaningVi =
        typeof record.meaningVi === 'string' ? record.meaningVi.trim() : '';
      if (!word || !meaningVi) continue;
      const lower = word.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);

      const rawType =
        typeof record.type === 'string' && record.type.trim()
          ? record.type.trim()
          : this.inferWordType(lower);
      const phonetic =
        typeof record.phonetic === 'string' && record.phonetic.trim()
          ? record.phonetic.trim()
          : `/${lower}/`;
      const example =
        typeof record.example === 'string' && record.example.trim()
          ? record.example.trim()
          : this.findSentence(text, word) || text.trim();
      const context =
        typeof record.context === 'string' && record.context.trim()
          ? record.context.trim()
          : 'ngữ cảnh trong đoạn văn được cung cấp';

      results.push({
        word,
        meaningVi,
        type: this.normalizeWordTypeAlias(rawType),
        phonetic,
        example,
        context,
      });
      if (results.length >= maxWords) break;
    }

    return results;
  }

  private extractVocabularyHeuristic(
    text: string,
    maxWords = 10,
  ): ExtractedWordItem[] {
    const knownWords: Record<
      string,
      { meaningVi: string; type: string; phonetic: string; context: string }
    > = {
      resilience: {
        meaningVi: 'Khả năng phục hồi, sự kiên cường',
        type: 'noun',
        phonetic: '/rɪˈzɪl.jəns/',
        context: 'tâm lý học và đời sống',
      },
      withstand: {
        meaningVi: 'Chịu đựng, chống chịu',
        type: 'verb',
        phonetic: '/wɪðˈstænd/',
        context: 'hành động chịu đựng thử thách',
      },
      mitigate: {
        meaningVi: 'Giảm nhẹ, làm dịu bớt',
        type: 'verb',
        phonetic: '/ˈmɪt.ə.ɡeɪt/',
        context: 'giảm tác động hoặc rủi ro',
      },
      repetition: {
        meaningVi: 'Sự lặp lại',
        type: 'noun',
        phonetic: '/ˌrep.əˈtɪʃ.ən/',
        context: 'quá trình học tập và ghi nhớ',
      },
    };
    const stopWords = new Set([
      'about',
      'after',
      'because',
      'before',
      'between',
      'could',
      'from',
      'have',
      'into',
      'mastering',
      'requires',
      'should',
      'their',
      'there',
      'these',
      'those',
      'which',
      'within',
    ]);
    const candidates = [...text.matchAll(/[A-Za-z][A-Za-z'-]{5,}/g)]
      .map((match) => match[0].replace(/^['-]+|['-]+$/g, ''))
      .filter((word) => !stopWords.has(word.toLowerCase()))
      .filter(
        (word, index, words) =>
          words.findIndex(
            (item) => item.toLowerCase() === word.toLowerCase(),
          ) === index,
      )
      .slice(0, maxWords);

    return candidates.map((candidate) => {
      const key = candidate.toLowerCase();
      const metadata = knownWords[key] || {
        meaningVi: `Từ vựng tiếng Anh: ${candidate}`,
        type: this.inferWordType(key),
        phonetic: `/${key}/`,
        context: 'ngữ cảnh trong đoạn văn được cung cấp',
      };
      const example = this.findSentence(text, candidate) || text.trim();
      return {
        word: candidate,
        meaningVi: metadata.meaningVi,
        type: metadata.type,
        phonetic: metadata.phonetic,
        example,
        context: metadata.context,
      };
    });
  }

  private inferWordType(word: string) {
    if (/(tion|ment|ness|ity|ance|ence)$/.test(word)) return 'noun';
    if (/(ly)$/.test(word)) return 'adv';
    if (/(ed|ing)$/.test(word)) return 'verb';
    if (/(ful|ous|ive|able|al)$/.test(word)) return 'adj';
    return 'other';
  }

  private normalizeWordTypeAlias(type: string) {
    const normalized = type
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_');
    const aliases: Record<string, string> = {
      adjective: 'adj',
      adverb: 'adv',
      verb_phrase: 'verb_phrase',
      noun_phrase: 'noun_phrase',
      phrasal_verb: 'phrasal_verb',
    };
    return aliases[normalized] || normalized;
  }

  private findSentence(text: string, word: string) {
    return text
      .split(/(?<=[.!?])\s+/)
      .find((sentence) =>
        new RegExp(`\\b${this.escapeRegExp(word)}\\b`, 'i').test(sentence),
      )
      ?.trim();
  }

  private escapeRegExp(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  async create(userId: number, data: CreateWordDto) {
    const {
      word,
      meaningVi,
      example,
      type,
      phonetic,
      audioUrl,
      synonyms,
      antonyms,
    } = data;

    // Normalize type
    const validTypes = await this.getValidTypes(userId);
    let normalizedType = (type || 'other').toLowerCase().trim();
    if (normalizedType.includes('/') || normalizedType.includes(',')) {
      normalizedType = normalizedType.split(/[/,]/)[0].trim();
    }
    normalizedType = this.normalizeWordTypeAlias(normalizedType);
    if (!validTypes.includes(normalizedType)) normalizedType = 'other';

    const trimmedWord = typeof word === 'string' ? word.trim() : word;
    if (!trimmedWord) {
      throw new BadRequestException('error.word.required');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        // 1. Create the word
        const newWord = await tx.word.create({
          data: {
            word: trimmedWord,
            meaningVi:
              typeof meaningVi === 'string' ? meaningVi.trim() : meaningVi,
            example,
            phonetic,
            audioUrl,
            type: normalizedType,
            ownerId: userId,
          },
        });

        // 2. Create relations if any
        if (synonyms && synonyms.length > 0) {
          await tx.wordRelation.createMany({
            data: synonyms.map((val: string) => ({
              type: 'synonym',
              value: val,
              wordId: newWord.id,
            })),
          });
        }
        if (antonyms && antonyms.length > 0) {
          await tx.wordRelation.createMany({
            data: antonyms.map((val: string) => ({
              type: 'antonym',
              value: val,
              wordId: newWord.id,
            })),
          });
        }

        // 3. Initialize SRS Review state
        await tx.review.create({
          data: {
            wordId: newWord.id,
            nextReview: BigInt(Date.now()),
            interval: 0,
            easeFactor: 2.5,
          },
        });

        const formattedResult = await tx.word.findUnique({
          where: { id: newWord.id },
          include: { relations: true, reviews: true },
        });

        return this.formatWord(formattedResult);
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('error.word.duplicate');
      }
      throw error;
    }
  }

  private formatWord(word: FormattableWord | null) {
    if (!word) return null;
    return {
      ...word,
      id: Number(word.id),
      ownerId: Number(word.ownerId),
      createdAt: Number(word.createdAt),
      updatedAt: Number(word.updatedAt),
      relations: word.relations?.map((rel) => ({
        ...rel,
        id: Number(rel.id),
        wordId: Number(rel.wordId),
        createdAt: Number(rel.createdAt),
        updatedAt: Number(rel.updatedAt),
      })),
      reviews: word.reviews?.map((rev) => ({
        ...rev,
        id: Number(rev.id),
        wordId: Number(rev.wordId),
        createdAt: Number(rev.createdAt),
        updatedAt: Number(rev.updatedAt),
        lastReviewed: rev.lastReviewed ? Number(rev.lastReviewed) : null,
        nextReview: rev.nextReview ? Number(rev.nextReview) : null,
      })),
    };
  }

  async find(
    userId: number,
    filters: {
      search?: string;
      type?: string;
      status?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const { search, type, status, page, limit } = filters;
    const pageNum = page || 1;
    const limitNum = limit || 20;
    const skip = (pageNum - 1) * limitNum;

    const where: Prisma.WordWhereInput = {
      ownerId: userId,
      moderationStatus: { not: ModerationStatus.REJECTED },
    };

    if (search) {
      where.OR = [
        { word: { contains: search, mode: 'insensitive' } },
        { meaningVi: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (type && type !== 'all') {
      where.type = type;
    }

    if (status && status !== 'all') {
      if (status === 'mastered') {
        where.reviews = {
          some: {
            repetitions: { gte: 4 },
            interval: { gte: 14 },
          },
        };
      } else if (status === 'learning') {
        where.reviews = {
          some: {
            OR: [
              { lastReviewed: { not: null } },
              { correctCount: { gt: 0 } },
              { wrongCount: { gt: 0 } },
            ],
            NOT: {
              AND: [{ repetitions: { gte: 4 } }, { interval: { gte: 14 } }],
            },
          },
        };
      } else if (status === 'new') {
        where.reviews = {
          some: {
            lastReviewed: null,
            correctCount: 0,
            wrongCount: 0,
          },
        };
      }
    }

    const [words, total] = await Promise.all([
      this.prisma.word.findMany({
        where,
        include: {
          relations: true,
          reviews: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
        skip,
        take: limitNum,
      }),
      this.prisma.word.count({ where }),
    ]);

    // Format BigInt to Number or String for JSON response
    const formattedWords = words.map((w) => this.formatWord(w));

    return {
      data: formattedWords,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    };
  }

  async findOne(userId: number, id: number) {
    const word = await this.prisma.word.findFirst({
      where: { id, ownerId: userId },
      include: {
        relations: true,
        reviews: true,
      },
    });

    if (!word) throw new NotFoundException('error.word.not_found');

    return this.formatWord(word);
  }

  async update(userId: number, id: number, data: UpdateWordDto) {
    const { word, meaningVi, example, type, phonetic, audioUrl } = data;

    // Normalize type if provided
    let normalizedType = type;
    if (type) {
      const validTypes = await this.getValidTypes(userId);
      normalizedType = type.toLowerCase().trim();
      if (normalizedType.includes('/') || normalizedType.includes(',')) {
        normalizedType = normalizedType.split(/[/,]/)[0].trim();
      }
      normalizedType = this.normalizeWordTypeAlias(normalizedType);
      if (!validTypes.includes(normalizedType)) normalizedType = 'other';
    }

    const updateData: Prisma.WordUpdateInput = {
      updatedAt: BigInt(Date.now()),
    };
    if (word !== undefined) {
      const trimmedWord = typeof word === 'string' ? word.trim() : word;
      if (!trimmedWord) {
        throw new BadRequestException('error.word.required');
      }
      updateData.word = trimmedWord;
    }
    if (meaningVi !== undefined) {
      updateData.meaningVi =
        typeof meaningVi === 'string' ? meaningVi.trim() : meaningVi;
    }
    if (example !== undefined) updateData.example = example;
    if (phonetic !== undefined) updateData.phonetic = phonetic;
    if (audioUrl !== undefined) updateData.audioUrl = audioUrl;
    if (normalizedType !== undefined) updateData.type = normalizedType;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existingWord = await tx.word.findFirst({
          where: { id, ownerId: userId },
          select: { id: true, moderationStatus: true },
        });

        if (!existingWord) {
          throw new NotFoundException('error.word.not_found');
        }

        if (existingWord.moderationStatus === ModerationStatus.NEEDS_EDIT) {
          updateData.moderationStatus = ModerationStatus.PENDING;
          updateData.rejectReason = null;
        }

        await tx.word.update({
          where: { id },
          data: updateData,
        });

        // Update relations if provided
        if (data.synonyms !== undefined) {
          await tx.wordRelation.deleteMany({
            where: { wordId: id, type: 'synonym' },
          });
          if (data.synonyms && data.synonyms.length > 0) {
            await tx.wordRelation.createMany({
              data: data.synonyms.map((val: string) => ({
                type: 'synonym',
                value: val,
                wordId: id,
              })),
            });
          }
        }

        if (data.antonyms !== undefined) {
          await tx.wordRelation.deleteMany({
            where: { wordId: id, type: 'antonym' },
          });
          if (data.antonyms && data.antonyms.length > 0) {
            await tx.wordRelation.createMany({
              data: data.antonyms.map((val: string) => ({
                type: 'antonym',
                value: val,
                wordId: id,
              })),
            });
          }
        }

        const result = await tx.word.findUnique({
          where: { id },
          include: { relations: true, reviews: true },
        });

        return this.formatWord(result);
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('error.word.duplicate');
      }
      throw error;
    }
  }

  async destroy(userId: number, id: number) {
    const word = await this.prisma.word.findFirst({
      where: { id, ownerId: userId },
    });

    if (!word) throw new NotFoundException('error.word.not_found');

    return this.prisma.$transaction(async (tx) => {
      await tx.wordRelation.deleteMany({ where: { wordId: id } });
      await tx.review.deleteMany({ where: { wordId: id } });
      const deleted = await tx.word.delete({ where: { id } });
      return this.formatWord(deleted);
    });
  }

  async destroyBulk(userId: number, wordIds: number[]) {
    if (!wordIds || !wordIds.length) {
      throw new BadRequestException('error.word.no_ids');
    }

    const words = await this.prisma.word.findMany({
      where: {
        id: { in: wordIds },
        ownerId: userId,
      },
      select: { id: true },
    });

    const verifiedWordIds = words.map((w) => w.id);

    if (verifiedWordIds.length > 0) {
      return this.prisma.$transaction(async (tx) => {
        await tx.wordRelation.deleteMany({
          where: { wordId: { in: verifiedWordIds } },
        });
        await tx.review.deleteMany({
          where: { wordId: { in: verifiedWordIds } },
        });
        const result = await tx.word.deleteMany({
          where: { id: { in: verifiedWordIds } },
        });
        return { success: true, count: result.count };
      });
    }

    return { success: true, count: 0 };
  }

  async importBulk(
    userId: number,
    words: Array<{
      word: string;
      meaningVi: string;
      example?: string;
      contextVi?: string;
      type?: string;
      phonetic?: string;
      audioUrl?: string;
    }>,
  ) {
    const validTypes = await this.getValidTypes(userId);

    const uniqueWords = Array.from(
      new Map(
        words.map((item) => [
          item.word.trim(),
          { ...item, word: item.word.trim() },
        ]),
      ).values(),
    );
    const existing = await this.prisma.word.findMany({
      where: {
        ownerId: userId,
        word: { in: uniqueWords.map(({ word }) => word) },
      },
      select: { word: true },
    });
    const existingWords = new Set(existing.map(({ word }) => word));
    const pendingWords = uniqueWords.filter(
      ({ word }) => !existingWords.has(word),
    );

    if (pendingWords.length === 0) return { imported: 0 };

    const nextReview = BigInt(Date.now());
    const importedWords = await this.prisma.$transaction(async (tx) => {
      const created = await tx.word.createManyAndReturn({
        data: pendingWords.map(
          ({
            word,
            meaningVi,
            example,
            contextVi,
            type,
            phonetic,
            audioUrl,
          }) => {
            let normalizedType = (type || 'other').toLowerCase().trim();
            if (normalizedType.includes('/') || normalizedType.includes(',')) {
              normalizedType = normalizedType.split(/[/,]/)[0].trim();
            }
            normalizedType = this.normalizeWordTypeAlias(normalizedType);
            if (!validTypes.includes(normalizedType)) normalizedType = 'other';

            return {
              word,
              meaningVi,
              example: example?.trim() || contextVi?.trim() || '',
              phonetic: phonetic || null,
              audioUrl: audioUrl || null,
              type: normalizedType,
              ownerId: userId,
            };
          },
        ),
        skipDuplicates: true,
        select: { id: true },
      });

      await tx.review.createMany({
        data: created.map(({ id }) => ({
          wordId: id,
          nextReview,
          interval: 0,
          easeFactor: 2.5,
        })),
      });

      return created;
    });

    return { imported: importedWords.length };
  }

  async getDashboardStats(userId: number) {
    const now = BigInt(Date.now() + 10 * 60 * 1000); // 10 min buffer for precision loss

    const [totalWords, dueReviewsCount, recentWords, studyStats] =
      await Promise.all([
        this.prisma.word.count({ where: { ownerId: userId } }),
        this.prisma.review.count({
          where: {
            nextReview: { lte: now },
            word: { ownerId: userId },
          },
        }),
        this.prisma.word.findMany({
          where: { ownerId: userId },
          include: {
            relations: true,
            reviews: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 3,
        }),
        this.reviewService.getStudyStats(userId),
      ]);

    const formattedRecentWords = recentWords.map((w) => {
      const review = w.reviews[0];
      const progress = review
        ? Math.min(
            Math.round(((review.repetitions ?? review.correctCount) / 5) * 100),
            100,
          )
        : 0;

      return {
        ...w,
        progress,
        createdAt: Number(w.createdAt),
        updatedAt: Number(w.updatedAt),
        relations: w.relations.map((rel) => ({
          ...rel,
          createdAt: Number(rel.createdAt),
          updatedAt: Number(rel.updatedAt),
        })),
        reviews: w.reviews.map((rev) => ({
          ...rev,
          createdAt: Number(rev.createdAt),
          updatedAt: Number(rev.updatedAt),
          lastReviewed: rev.lastReviewed ? Number(rev.lastReviewed) : null,
          nextReview: rev.nextReview ? Number(rev.nextReview) : null,
        })),
      };
    });

    return {
      totalWords,
      dueReviewsCount,
      recentWords: formattedRecentWords,
      streak: studyStats.streak,
      weeklyActivity: studyStats.weeklyActivity,
      accuracy: studyStats.accuracy,
      totalTimeSpentMinutes: studyStats.totalTimeSpentMinutes,
    };
  }

  private async getValidTypes(userId: number): Promise<string[]> {
    return this.settingsService.getValidTypes(userId);
  }
}
