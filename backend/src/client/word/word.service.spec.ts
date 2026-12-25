import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { WordService } from './word.service';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { ReviewService } from '../review/review.service';

describe('WordService', () => {
  let service: WordService;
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
      ],
    }).compile();

    service = module.get<WordService>(WordService);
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

  it('extracts deduplicated vocabulary candidates from text', () => {
    const result = service.extractVocabulary(
      'Resilience helps learners withstand setbacks and mitigate stress.',
      3,
    );
    expect(result.success).toBe(true);
    expect(result.words.length).toBeLessThanOrEqual(3);
    expect(result.words[0].word.toLowerCase()).toBe('resilience');
  });
});
