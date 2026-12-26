import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { WordService } from './word.service';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { ReviewService } from '../review/review.service';

describe('WordService', () => {
  let service: WordService;
  const configService = {
    get: jest.fn(),
  };
  const prisma = {
    word: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    wordRelation: {
      createMany: jest.fn(),
    },
    review: {
      create: jest.fn(),
    },
    $transaction: jest.fn((cb: (tx: unknown) => Promise<unknown>) =>
      cb(prisma),
    ),
  };
  const settingsService = {
    getValidTypes: jest.fn(),
  };
  const reviewService = {
    getStudyStats: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    configService.get.mockReturnValue(undefined);
    settingsService.getValidTypes.mockResolvedValue([
      'noun',
      'verb',
      'adj',
      'adv',
      'other',
    ]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WordService,
        { provide: PrismaService, useValue: prisma },
        { provide: SettingsService, useValue: settingsService },
        { provide: ReviewService, useValue: reviewService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<WordService>(WordService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rejects empty word on create', async () => {
    await expect(
      service.create(1, { word: '   ', meaningVi: 'nghĩa' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('normalizes word type alias, creates relations and initial review', async () => {
    const now = BigInt(Date.now());
    prisma.word.create.mockResolvedValue({ id: 10 });
    prisma.word.findUnique.mockResolvedValue({
      id: 10,
      word: 'resilient',
      meaningVi: 'kiên cường',
      type: 'adj',
      ownerId: 1,
      createdAt: now,
      updatedAt: now,
      relations: [
        {
          id: 1,
          wordId: 10,
          type: 'synonym',
          value: 'strong',
          createdAt: now,
          updatedAt: now,
        },
      ],
      reviews: [
        {
          id: 2,
          wordId: 10,
          interval: 0,
          easeFactor: 2.5,
          createdAt: now,
          updatedAt: now,
          lastReviewed: null,
          nextReview: now,
        },
      ],
    });

    const result = await service.create(1, {
      word: ' resilient ',
      meaningVi: ' kiên cường ',
      type: 'Adjective',
      synonyms: ['strong'],
    });

    expect(prisma.word.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          word: 'resilient',
          meaningVi: 'kiên cường',
          type: 'adj',
          ownerId: 1,
        }),
      }),
    );
    expect(prisma.wordRelation.createMany).toHaveBeenCalledTimes(1);
    expect(prisma.review.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ wordId: 10, easeFactor: 2.5 }),
      }),
    );
    expect(result?.id).toBe(10);
  });

  it('maps Prisma P2002 unique constraint error to ConflictException', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      { code: 'P2002', clientVersion: '7.5.0' },
    );
    prisma.word.create.mockRejectedValue(p2002);

    await expect(
      service.create(1, { word: 'duplicate', meaningVi: 'trùng lặp' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('falls back to heuristic extraction when GEMINI_API_KEY is not configured', async () => {
    const result = await service.extractVocabulary(
      'Resilience helps learners withstand setbacks and mitigate stress.',
      3,
    );
    expect(result.success).toBe(true);
    expect(result.source).toBe('heuristic');
    expect(result.words.length).toBeLessThanOrEqual(3);
    expect(result.words[0].word.toLowerCase()).toBe('resilience');
  });

  it('uses Gemini API when GEMINI_API_KEY is configured and normalizes returned vocabulary', async () => {
    configService.get.mockImplementation((key: string) =>
      key === 'GEMINI_API_KEY' ? 'test-gemini-key' : undefined,
    );
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify([
                    {
                      word: 'serendipity',
                      meaningVi: 'sự tình cờ may mắn',
                      type: 'noun',
                      phonetic: '/ˌser.ənˈdɪp.ə.ti/',
                      example: 'Finding that book was pure serendipity.',
                      context: 'đời sống hàng ngày',
                    },
                    {
                      word: 'pragmatic',
                      meaningVi: 'thực tế, thực dụng',
                      type: 'adjective',
                      phonetic: '/præɡˈmæt.ɪk/',
                      example: 'We need a pragmatic approach.',
                      context: 'công việc',
                    },
                  ]),
                },
              ],
            },
          },
        ],
      }),
    } as unknown as Response);

    const result = await service.extractVocabulary(
      'Finding that book was pure serendipity and a pragmatic win.',
      5,
    );

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(result.source).toBe('gemini');
    expect(result.words).toHaveLength(2);
    expect(result.words[1].type).toBe('adj');
  });

  it('falls back to heuristic extraction if Gemini API returns an error', async () => {
    configService.get.mockImplementation((key: string) =>
      key === 'GEMINI_API_KEY' ? 'test-gemini-key' : undefined,
    );
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 503,
    } as unknown as Response);

    const result = await service.extractVocabulary(
      'Resilience helps learners withstand setbacks.',
      3,
    );

    expect(result.success).toBe(true);
    expect(result.source).toBe('heuristic');
    expect(result.keySource).toBe('none');
    expect(result.fallbackReason).toBe('provider_error');
    expect(result.words.length).toBeGreaterThan(0);
  });

  it('prioritizes user BYOK API key and selected model over server GEMINI_API_KEY', async () => {
    configService.get.mockImplementation((key: string) =>
      key === 'GEMINI_API_KEY' ? 'server-gemini-key' : undefined,
    );
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: '```json\n[{"word":"tenacity","meaningVi":"sự kiên trì","type":"noun","phonetic":"/təˈnæs.ə.ti/","example":"Tenacity pays off.","context":"động lực"}]\n```',
                },
              ],
            },
          },
        ],
      }),
    } as unknown as Response);

    const result = await service.extractVocabulary(
      'Tenacity pays off when building long-term vocabulary habits.',
      5,
      {
        apiKey: '  user-byok-secret-key-12345  ',
        model: 'gemini-2.5-flash-lite',
      },
    );

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent',
      expect.objectContaining({
        headers: expect.objectContaining({
          'x-goog-api-key': 'user-byok-secret-key-12345',
        }),
      }),
    );
    expect(result.source).toBe('gemini');
    expect(result.keySource).toBe('user');
    expect(result.model).toBe('gemini-2.5-flash-lite');
    expect(result.words).toHaveLength(1);
    expect(result.words[0].word).toBe('tenacity');
  });

  it('falls back to server GEMINI_API_KEY when user BYOK key fails', async () => {
    configService.get.mockImplementation((key: string) =>
      key === 'GEMINI_API_KEY' ? 'server-gemini-key' : undefined,
    );
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify([
                      {
                        word: 'resilience',
                        meaningVi: 'khả năng phục hồi',
                        type: 'noun',
                        phonetic: '/rɪˈzɪl.jəns/',
                        example: 'Resilience matters.',
                        context: 'tâm lý',
                      },
                    ]),
                  },
                ],
              },
            },
          ],
        }),
      } as unknown as Response);

    const result = await service.extractVocabulary(
      'Resilience matters for consistent language study.',
      4,
      {
        apiKey: 'bad-user-key-99999',
        model: 'gemini-2.5-flash',
      },
    );

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(result.source).toBe('gemini');
    expect(result.keySource).toBe('server');
    expect(result.words).toHaveLength(1);
  });

  it('never logs user BYOK API key and reports invalid_key fallback reason on 403', async () => {
    const secretKey = 'AIzaSySuperSecretUserKeyDoNotLog12345';
    const warnSpy = jest
      .spyOn(
        (service as unknown as { logger: { warn: (msg: string) => void } })
          .logger,
        'warn',
      )
      .mockImplementation(() => undefined);
    jest
      .spyOn(global, 'fetch')
      .mockRejectedValue(new Error(`Request failed with key ${secretKey}`));

    const result = await service.extractVocabulary(
      'Resilience helps learners withstand setbacks and mitigate stress.',
      3,
      { apiKey: secretKey },
    );

    expect(result.source).toBe('heuristic');
    expect(result.keySource).toBe('none');
    expect(result.fallbackReason).toBe('provider_error');
    expect(warnSpy).toHaveBeenCalledTimes(1);
    const loggedMessage = warnSpy.mock.calls[0][0];
    expect(loggedMessage).not.toContain(secretKey);
    expect(loggedMessage).toContain('[REDACTED]');

    // Also verify 403 -> invalid_key and 429 -> rate_limited
    jest.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 403,
    } as unknown as Response);
    const forbiddenResult = await service.extractVocabulary(
      'Resilience helps learners withstand setbacks and mitigate stress.',
      3,
      { apiKey: secretKey },
    );
    expect(forbiddenResult.fallbackReason).toBe('invalid_key');

    jest.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 429,
    } as unknown as Response);
    const rateLimitedResult = await service.extractVocabulary(
      'Resilience helps learners withstand setbacks and mitigate stress.',
      3,
      { apiKey: secretKey },
    );
    expect(rateLimitedResult.fallbackReason).toBe('rate_limited');
  });

  it('extracts vocabulary using OpenAI, Groq, and OpenRouter BYOK providers', async () => {
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  words: [
                    {
                      word: 'meticulous',
                      meaningVi: 'tỉ mỉ, kỹ lưỡng',
                      type: 'adjective',
                      phonetic: '/məˈtɪk.jə.ləs/',
                      example: 'She kept meticulous notes.',
                      context: 'công việc',
                    },
                  ],
                }),
              },
            },
          ],
        }),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content:
                  '```json\n[{"word":"alacrity","meaningVi":"sự hăng hái","type":"noun","phonetic":"/əˈlæk.rə.ti/","example":"He accepted with alacrity.","context":"giao tiếp"}]\n```',
              },
            },
          ],
        }),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify([
                  {
                    word: 'ubiquitous',
                    meaningVi: 'phổ biến khắp nơi',
                    type: 'adj',
                    phonetic: '/juːˈbɪk.wɪ.təs/',
                    example: 'Smartphones are ubiquitous today.',
                    context: 'công nghệ',
                  },
                ]),
              },
            },
          ],
        }),
      } as unknown as Response);

    const openAiRes = await service.extractVocabulary(
      'She kept meticulous notes during the complex product launch.',
      5,
      {
        provider: 'openai',
        apiKey: 'sk-test-openai-key-1234567890',
        model: 'gpt-4o-mini',
      },
    );
    expect(openAiRes.source).toBe('openai');
    expect(openAiRes.provider).toBe('openai');
    expect(openAiRes.keySource).toBe('user');
    expect(openAiRes.model).toBe('gpt-4o-mini');
    expect(openAiRes.words[0].type).toBe('adj');
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      'https://api.openai.com/v1/chat/completions',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer sk-test-openai-key-1234567890',
        }),
      }),
    );

    const groqRes = await service.extractVocabulary(
      'He accepted the challenging assignment with remarkable alacrity.',
      5,
      {
        provider: 'groq',
        apiKey: 'gsk_test_groq_key_1234567890',
        model: 'llama-3.3-70b-versatile',
      },
    );
    expect(groqRes.source).toBe('groq');
    expect(groqRes.provider).toBe('groq');
    expect(groqRes.words[0].word).toBe('alacrity');
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      'https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer gsk_test_groq_key_1234567890',
        }),
      }),
    );

    const openRouterRes = await service.extractVocabulary(
      'Smartphones have become ubiquitous across modern daily life.',
      5,
      {
        provider: 'openrouter',
        apiKey: 'sk-or-v1-test-openrouter-key-12345',
        model: 'openrouter/free',
      },
    );
    expect(openRouterRes.source).toBe('openrouter');
    expect(openRouterRes.provider).toBe('openrouter');
    expect(openRouterRes.words[0].word).toBe('ubiquitous');
    expect(fetchSpy).toHaveBeenNthCalledWith(
      3,
      'https://openrouter.ai/api/v1/chat/completions',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer sk-or-v1-test-openrouter-key-12345',
          'HTTP-Referer': 'https://lexi-note.vercel.app',
          'X-Title': 'LexiNote',
        }),
      }),
    );
  });

  it('falls back from failed non-Gemini BYOK provider to server Gemini with default Gemini model', async () => {
    configService.get.mockImplementation((key: string) =>
      key === 'GEMINI_API_KEY' ? 'server-gemini-key' : undefined,
    );
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify([
                      {
                        word: 'resilience',
                        meaningVi: 'khả năng phục hồi',
                        type: 'noun',
                        phonetic: '/rɪˈzɪl.jəns/',
                        example: 'Resilience matters.',
                        context: 'tâm lý',
                      },
                    ]),
                  },
                ],
              },
            },
          ],
        }),
      } as unknown as Response);

    const result = await service.extractVocabulary(
      'Resilience matters for consistent language learning habits.',
      4,
      {
        provider: 'openai',
        apiKey: 'sk-bad-openai-key-1234567890',
        model: 'gpt-4o-mini',
      },
    );

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      expect.any(Object),
    );
    expect(result.source).toBe('gemini');
    expect(result.keySource).toBe('server');
    expect(result.model).toBe('gemini-2.5-flash');
  });

  it('tests BYOK AI connectivity across providers without logging secrets', async () => {
    const missingRes = await service.testAiConnection({ provider: 'groq' });
    expect(missingRes.ok).toBe(false);
    expect(missingRes.reason).toBe('missing_key');

    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({ ok: true, status: 200 } as unknown as Response)
      .mockResolvedValueOnce({ ok: true, status: 200 } as unknown as Response)
      .mockResolvedValueOnce({ ok: false, status: 401 } as unknown as Response)
      .mockResolvedValueOnce({ ok: false, status: 429 } as unknown as Response);

    const geminiOk = await service.testAiConnection({
      provider: 'gemini',
      apiKey: 'AIzaSyValidTestKey1234567890',
      model: 'gemini-2.5-flash-lite',
    });
    expect(geminiOk.ok).toBe(true);
    expect(geminiOk.provider).toBe('gemini');
    expect(geminiOk.model).toBe('gemini-2.5-flash-lite');
    expect(geminiOk.latencyMs).toBeGreaterThanOrEqual(1);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent',
      expect.objectContaining({
        headers: expect.objectContaining({
          'x-goog-api-key': 'AIzaSyValidTestKey1234567890',
        }),
      }),
    );

    const openRouterOk = await service.testAiConnection({
      provider: 'openrouter',
      apiKey: 'sk-or-v1-testkey12345678901234',
      model: 'openrouter/free',
    });
    expect(openRouterOk.ok).toBe(true);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      'https://openrouter.ai/api/v1/chat/completions',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer sk-or-v1-testkey12345678901234',
          'HTTP-Referer': 'https://lexi-note.vercel.app',
          'X-Title': 'LexiNote',
        }),
      }),
    );

    const invalidRes = await service.testAiConnection({
      provider: 'openai',
      apiKey: 'sk-bad-key-12345678901234',
      model: 'gpt-4o-mini',
    });
    expect(invalidRes.ok).toBe(false);
    expect(invalidRes.reason).toBe('invalid_key');

    const rateRes = await service.testAiConnection({
      provider: 'groq',
      apiKey: 'gsk_rate_limited_1234567890',
      model: 'llama-3.3-70b-versatile',
    });
    expect(rateRes.ok).toBe(false);
    expect(rateRes.reason).toBe('rate_limited');

    const secretKey = 'gsk_SuperSecretDoNotLog99999999';
    const warnSpy = jest
      .spyOn(
        (service as unknown as { logger: { warn: (msg: string) => void } })
          .logger,
        'warn',
      )
      .mockImplementation(() => undefined);
    jest
      .spyOn(global, 'fetch')
      .mockRejectedValueOnce(new Error(`Network error with ${secretKey}`));
    const netErr = await service.testAiConnection({
      provider: 'groq',
      apiKey: secretKey,
      model: 'llama-3.3-70b-versatile',
    });
    expect(netErr.ok).toBe(false);
    expect(netErr.reason).toBe('provider_error');
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).not.toContain(secretKey);
    expect(warnSpy.mock.calls[0][0]).toContain('[REDACTED]');
  });

  it('looks up single words with BYOK AI context tailoring and handles keyless/errors safely', async () => {
    const missing = await service.lookupWordWithAi('serendipity');
    expect(missing.ok).toBe(false);
    expect(missing.reason).toBe('missing_key');

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                word: 'serendipity',
                meaningVi: 'sự tình cờ may mắn',
                type: 'noun',
                phonetic: '/ˌser.ənˈdɪp.ə.ti/',
                example: 'Finding that rare book was pure serendipity.',
                definitionEn:
                  'The occurrence of events by chance in a happy way.',
                synonyms: ['chance', 'luck', 'Luck'],
                antonyms: ['misfortune'],
              }),
            },
          },
        ],
      }),
    } as unknown as Response);

    const aiRes = await service.lookupWordWithAi('serendipity', {
      contextSentence: 'Finding that rare book was pure serendipity.',
      provider: 'groq',
      apiKey: 'gsk_LookupTestKey12345678901234',
      model: 'llama-3.3-70b-versatile',
    });

    expect(aiRes.ok).toBe(true);
    expect(aiRes.source).toBe('groq');
    expect(aiRes.keySource).toBe('user');
    expect(aiRes.entry?.meaningVi).toBe('sự tình cờ may mắn');
    expect(aiRes.entry?.synonyms).toEqual(['chance', 'luck']);
    expect(aiRes.entry?.antonyms).toEqual(['misfortune']);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer gsk_LookupTestKey12345678901234',
        }),
      }),
    );
  });
});
