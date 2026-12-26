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
import { PrismaService } from '../src/prisma/prisma.service';
import { SettingsService } from '../src/client/settings/settings.service';
import { ReviewService } from '../src/client/review/review.service';
import { JwtAuthGuard } from '../src/client/auth/jwt-auth.guard';
import { isAllowedCorsOrigin } from '../src/common/utils/cors.util';

describe('LexiNote API Health & BYOK AI Extract (e2e)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [MetaController, WordController],
      providers: [
        WordService,
        { provide: PrismaService, useValue: {} },
        { provide: SettingsService, useValue: { getValidTypes: jest.fn() } },
        { provide: ReviewService, useValue: { getStudyStats: jest.fn() } },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue(undefined) },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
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

  it('OPTIONS /api/v1/client/words/ai-extract allows X-Gemini-Api-Key header in CORS preflight', async () => {
    const res = await app.inject({
      method: 'OPTIONS',
      url: '/api/v1/client/words/ai-extract',
      headers: {
        origin: 'http://localhost:5173',
        'access-control-request-method': 'POST',
        'access-control-request-headers':
          'content-type,authorization,x-gemini-api-key',
      },
    });

    expect([200, 204]).toContain(res.statusCode);
    const allowHeaders = String(
      res.headers['access-control-allow-headers'] || '',
    ).toLowerCase();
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

  it('POST /api/v1/client/words/ai-extract rejects unsupported model values via ValidationPipe', async () => {
    const res = await app.inject({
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

    expect(res.statusCode).toBe(400);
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
});
