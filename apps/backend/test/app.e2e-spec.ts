import { Test, TestingModule } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { MetaController } from '../src/meta/meta.controller';
import { WordController } from '../src/client/word/word.controller';
import { WordService } from '../src/client/word/word.service';
import {
  NotificationController,
  NotificationDispatchController,
} from '../src/client/notification/notification.controller';
import { NotificationService } from '../src/client/notification/notification.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { SettingsService } from '../src/client/settings/settings.service';
import { ReviewService } from '../src/client/review/review.service';
import { JwtAuthGuard } from '../src/client/auth/jwt-auth.guard';
import { isAllowedCorsOrigin } from '../src/common/utils/cors.util';

describe('LexiNote API Health & BYOK AI Extract (e2e)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [
        MetaController,
        WordController,
        NotificationController,
        NotificationDispatchController,
      ],
      providers: [
        WordService,
        NotificationService,
        {
          provide: PrismaService,
          useValue: {
            user: { findMany: jest.fn().mockResolvedValue([]) },
            pushSubscription: { upsert: jest.fn() },
          },
        },
        { provide: SettingsService, useValue: { getValidTypes: jest.fn() } },
        { provide: ReviewService, useValue: { getStudyStats: jest.fn() } },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue(undefined) },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (ctx: {
          switchToHttp: () => { getRequest: () => Record<string, unknown> };
        }) => {
          const req = ctx.switchToHttp().getRequest();
          req.user = { userId: 1, email: 'e2e@lexinote.local' };
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    app.setGlobalPrefix('api/v1/client');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.enableCors({
      origin: async (origin: string | undefined) =>
        Promise.resolve(
          isAllowedCorsOrigin(origin, {
            allowedWebOrigins: ['http://localhost:5173'],
            allowChromeExtensions: true,
            allowedExtensionIds: [],
          }),
        ),
      methods: ['GET', 'HEAD', 'PUT', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'Accept',
        'Accept-Language',
        'X-Refresh-Token',
        'X-AI-Api-Key',
        'X-Gemini-Api-Key',
      ],
      credentials: true,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/client returns health status payload', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/client',
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toEqual(
      expect.objectContaining({
        status: 'ok',
        uptime: expect.any(Number),
      }),
    );
  });

  it('OPTIONS /api/v1/client/words/ai-extract allows X-AI-Api-Key and legacy X-Gemini-Api-Key headers in CORS preflight', async () => {
    const res = await app.inject({
      method: 'OPTIONS',
      url: '/api/v1/client/words/ai-extract',
      headers: {
        origin: 'http://localhost:5173',
        'access-control-request-method': 'POST',
        'access-control-request-headers':
          'content-type,authorization,x-ai-api-key,x-gemini-api-key',
      },
    });

    expect([200, 204]).toContain(res.statusCode);
    const allowHeaders = String(
      res.headers['access-control-allow-headers'] || '',
    ).toLowerCase();
    expect(allowHeaders).toContain('x-ai-api-key');
    expect(allowHeaders).toContain('x-gemini-api-key');
  });

  it('OPTIONS /api/v1/client/words/ai-extract allows valid chrome-extension origins', async () => {
    const extOrigin = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';
    const res = await app.inject({
      method: 'OPTIONS',
      url: '/api/v1/client/words/ai-extract',
      headers: {
        origin: extOrigin,
        'access-control-request-method': 'POST',
        'access-control-request-headers':
          'content-type,authorization,x-gemini-api-key',
      },
    });

    expect([200, 204]).toContain(res.statusCode);
    expect(res.headers['access-control-allow-origin']).toBe(extOrigin);
  });

  it('POST /api/v1/client/words/ai-extract uses BYOK X-Gemini-Api-Key header and model', async () => {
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
                      word: 'eloquent',
                      meaningVi: 'hùng biện, lưu loát',
                      type: 'adj',
                      phonetic: '/ˈel.ə.kwənt/',
                      example: 'She gave an eloquent speech on resilience.',
                      context: 'giao tiếp',
                    },
                  ]),
                },
              ],
            },
          },
        ],
      }),
    } as unknown as Response);

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/client/words/ai-extract',
      headers: {
        'content-type': 'application/json',
        'x-gemini-api-key': 'AIzaSyTestE2EUserKey1234567890',
      },
      payload: {
        text: 'She gave an eloquent speech on building resilience in tough times.',
        maxWords: 5,
        model: 'gemini-2.5-flash-lite',
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.source).toBe('gemini');
    expect(body.keySource).toBe('user');
    expect(body.model).toBe('gemini-2.5-flash-lite');
    expect(body.words).toHaveLength(1);
    expect(body.words[0].word).toBe('eloquent');
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent',
      expect.objectContaining({
        headers: expect.objectContaining({
          'x-goog-api-key': 'AIzaSyTestE2EUserKey1234567890',
        }),
      }),
    );
  });

  it('POST /api/v1/client/words/ai-extract uses BYOK X-AI-Api-Key with Groq provider and model', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify([
                {
                  word: 'tenacity',
                  meaningVi: 'sự kiên trì',
                  type: 'noun',
                  phonetic: '/təˈnæs.ə.ti/',
                  example: 'Tenacity helps learners finish tough goals.',
                  context: 'học tập',
                },
              ]),
            },
          },
        ],
      }),
    } as unknown as Response);

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/client/words/ai-extract',
      headers: {
        'content-type': 'application/json',
        'x-ai-api-key': 'gsk_TestGroqE2EKey1234567890',
      },
      payload: {
        text: 'Tenacity helps learners finish tough vocabulary goals over time.',
        maxWords: 5,
        provider: 'groq',
        model: 'llama-3.3-70b-versatile',
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.source).toBe('groq');
    expect(body.provider).toBe('groq');
    expect(body.keySource).toBe('user');
    expect(body.model).toBe('llama-3.3-70b-versatile');
    expect(body.words[0].word).toBe('tenacity');
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer gsk_TestGroqE2EKey1234567890',
        }),
      }),
    );
  });

  it('POST /api/v1/client/words/ai-extract rejects unsupported model values or provider/model mismatch via ValidationPipe', async () => {
    const invalidModelRes = await app.inject({
      method: 'POST',
      url: '/api/v1/client/words/ai-extract',
      headers: {
        'content-type': 'application/json',
      },
      payload: {
        text: 'Building resilience helps learners mitigate setbacks over time.',
        maxWords: 5,
        model: '../../evil-path',
      },
    });
    expect(invalidModelRes.statusCode).toBe(400);

    const mismatchRes = await app.inject({
      method: 'POST',
      url: '/api/v1/client/words/ai-extract',
      headers: {
        'content-type': 'application/json',
      },
      payload: {
        text: 'Building resilience helps learners mitigate setbacks over time.',
        maxWords: 5,
        provider: 'openai',
        model: 'gemini-2.5-flash',
      },
    });
    expect(mismatchRes.statusCode).toBe(400);
  });

  it('POST /api/v1/client/words/ai-extract falls back to heuristic when no key is provided', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/client/words/ai-extract',
      headers: {
        'content-type': 'application/json',
      },
      payload: {
        text: 'Resilience helps learners withstand setbacks and mitigate stress.',
        maxWords: 3,
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.source).toBe('heuristic');
    expect(body.keySource).toBe('none');
    expect(body.words.length).toBeGreaterThan(0);
  });

  it('POST /api/v1/client/words/ai-test validates BYOK key connectivity and rejects mismatched provider/model', async () => {
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({ ok: true, status: 200 } as unknown as Response);

    const okRes = await app.inject({
      method: 'POST',
      url: '/api/v1/client/words/ai-test',
      headers: {
        'content-type': 'application/json',
        'x-ai-api-key': 'gsk_TestE2EConnectionKey123456',
      },
      payload: {
        provider: 'groq',
        model: 'llama-3.3-70b-versatile',
      },
    });

    expect(okRes.statusCode).toBe(201);
    const okBody = okRes.json();
    expect(okBody.ok).toBe(true);
    expect(okBody.provider).toBe('groq');
    expect(okBody.model).toBe('llama-3.3-70b-versatile');
    expect(okBody.latencyMs).toBeGreaterThanOrEqual(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const missingKeyRes = await app.inject({
      method: 'POST',
      url: '/api/v1/client/words/ai-test',
      headers: {
        'content-type': 'application/json',
      },
      payload: {
        provider: 'openai',
        model: 'gpt-4o-mini',
      },
    });
    expect(missingKeyRes.statusCode).toBe(201);
    expect(missingKeyRes.json()).toEqual(
      expect.objectContaining({ ok: false, reason: 'missing_key' }),
    );

    const mismatchRes = await app.inject({
      method: 'POST',
      url: '/api/v1/client/words/ai-test',
      headers: {
        'content-type': 'application/json',
        'x-ai-api-key': 'sk-test-mismatch-key-1234567890',
      },
      payload: {
        provider: 'openai',
        model: 'gemini-2.5-flash',
      },
    });
    expect(mismatchRes.statusCode).toBe(400);
  });

  it('POST /api/v1/client/words/ai-lookup returns BYOK AI dictionary entry and validates DTO', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValueOnce({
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
                example: 'Meeting her in Paris was pure serendipity.',
                definitionEn: 'Finding good things unexpectedly.',
                synonyms: ['luck', 'chance'],
                antonyms: ['misfortune'],
              }),
            },
          },
        ],
      }),
    } as unknown as Response);

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/client/words/ai-lookup',
      headers: {
        'content-type': 'application/json',
        'x-ai-api-key': 'gsk_TestE2ELookupKey1234567890',
      },
      payload: {
        word: 'serendipity',
        contextSentence: 'Meeting her in Paris was pure serendipity.',
        provider: 'groq',
        model: 'llama-3.3-70b-versatile',
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.ok).toBe(true);
    expect(body.source).toBe('groq');
    expect(body.entry.meaningVi).toBe('sự tình cờ may mắn');
    expect(body.entry.synonyms).toEqual(['luck', 'chance']);

    const badReq = await app.inject({
      method: 'POST',
      url: '/api/v1/client/words/ai-lookup',
      headers: { 'content-type': 'application/json' },
      payload: {
        word: '',
        provider: 'groq',
      },
    });
    expect(badReq.statusCode).toBe(400);
  });

  it('GET /notifications/push/config, POST /notifications/push/subscribe validation, and POST /notifications/dispatch secret check', async () => {
    const prevSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = 'e2e-cron-secret-value';

    try {
      const cfgRes = await app.inject({
        method: 'GET',
        url: '/api/v1/client/notifications/push/config',
      });
      expect(cfgRes.statusCode).toBe(200);
      expect(cfgRes.json()).toEqual(
        expect.objectContaining({ configured: expect.any(Boolean) }),
      );

      // Reject non-HTTPS push endpoint (SSRF protection)
      const badSub = await app.inject({
        method: 'POST',
        url: '/api/v1/client/notifications/push/subscribe',
        headers: { 'content-type': 'application/json' },
        payload: {
          endpoint: 'http://127.0.0.1:1337/evil',
          keys: { p256dh: 'abc', auth: 'def' },
        },
      });
      expect(badSub.statusCode).toBe(400);

      // Dispatch rejects wrong secret
      const unauthDispatch = await app.inject({
        method: 'POST',
        url: '/api/v1/client/notifications/dispatch',
        headers: {
          'content-type': 'application/json',
          'x-cron-secret': 'wrong-secret',
        },
        payload: { dryRun: true },
      });
      expect(unauthDispatch.statusCode).toBe(401);

      // Dispatch succeeds with valid secret
      const okDispatch = await app.inject({
        method: 'POST',
        url: '/api/v1/client/notifications/dispatch',
        headers: {
          'content-type': 'application/json',
          'x-cron-secret': 'e2e-cron-secret-value',
        },
        payload: { dryRun: true, forceHour: 20 },
      });
      expect(okDispatch.statusCode).toBe(201);
      expect(okDispatch.json()).toMatchObject({
        processedUsers: 0,
        dryRun: true,
      });
    } finally {
      if (prevSecret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = prevSecret;
    }
  });
});
