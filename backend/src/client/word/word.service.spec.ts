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
    expect(result.words.length).toBeGreaterThan(0);
  });
});
