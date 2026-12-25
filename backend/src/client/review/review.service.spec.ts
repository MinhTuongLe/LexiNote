import { Test, TestingModule } from '@nestjs/testing';
import { ReviewService } from './review.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ReviewService', () => {
  let service: ReviewService;

  const mockPrisma = {
    word: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    review: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    reviewLog: {
      create: jest.fn(),
      createMany: jest.fn(),
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  mockPrisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
    cb(mockPrisma),
  );

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ReviewService>(ReviewService);
    jest.clearAllMocks();
    mockPrisma.reviewLog.findMany.mockResolvedValue([]);
  });

  describe('updateSRS', () => {
    it('resets repetitions to 0 on lapse while preserving lifetime correctCount and writing ReviewLog', async () => {
      const updatedAt = BigInt(1700000000000);
      mockPrisma.review.findFirst.mockResolvedValue({
        id: 10,
        wordId: 42,
        interval: 15,
        easeFactor: 2.5,
        repetitions: 4,
        correctCount: 8,
        wrongCount: 1,
        updatedAt,
        word: { id: 42, ownerId: 1 },
      });
      mockPrisma.review.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.review.findUnique.mockResolvedValue({
        id: 10,
        wordId: 42,
        interval: 1,
        easeFactor: 2.5,
        repetitions: 0,
        correctCount: 8,
        wrongCount: 2,
        lastReviewed: BigInt(Date.now()),
        nextReview: BigInt(Date.now() + 86400000),
        createdAt: updatedAt,
        updatedAt: BigInt(Date.now()),
      });

      const result = await service.updateSRS(1, 10, 1);

      expect(mockPrisma.review.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 10, updatedAt },
          data: expect.objectContaining({
            repetitions: 0,
            correctCount: 8,
            wrongCount: 2,
            interval: 1,
          }),
        }),
      );
      expect(mockPrisma.reviewLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 1,
            wordId: 42,
            quality: 1,
            isCorrect: false,
          }),
        }),
      );
      expect(result?.repetitions).toBe(0);
      expect(result?.correctCount).toBe(8);
    });

    it('advances SM-2 interval using repetitions and increments both repetitions and correctCount', async () => {
      const updatedAt = BigInt(1700000000000);
      mockPrisma.review.findFirst.mockResolvedValue({
        id: 11,
        wordId: 43,
        interval: 1,
        easeFactor: 2.5,
        repetitions: 1,
        correctCount: 5,
        wrongCount: 2,
        updatedAt,
        word: { id: 43, ownerId: 1 },
      });
      mockPrisma.review.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.review.findUnique.mockResolvedValue({
        id: 11,
        wordId: 43,
        interval: 6,
        easeFactor: 2.5,
        repetitions: 2,
        correctCount: 6,
        wrongCount: 2,
        lastReviewed: BigInt(Date.now()),
        nextReview: BigInt(Date.now() + 6 * 86400000),
        createdAt: updatedAt,
        updatedAt: BigInt(Date.now()),
      });

      const result = await service.updateSRS(1, 11, 4);

      expect(mockPrisma.review.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            repetitions: 2,
            correctCount: 6,
            interval: 6,
          }),
        }),
      );
      expect(mockPrisma.reviewLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 1,
            wordId: 43,
            quality: 4,
            isCorrect: true,
          }),
        }),
      );
      expect(result?.interval).toBe(6);
      expect(result?.repetitions).toBe(2);
    });
  });

  describe('getStudyStats', () => {
    it('should return empty stats if no reviews exist', async () => {
      mockPrisma.word.count.mockResolvedValue(0);
      mockPrisma.review.findMany.mockResolvedValue([]);

      const stats = await service.getStudyStats(1);

      expect(stats.streak).toBe(0);
      expect(stats.totalReviewed).toBe(0);
    });

    it('should calculate correct mastery breakdown', async () => {
      mockPrisma.word.count.mockResolvedValue(3);
      mockPrisma.review.findMany.mockResolvedValue([
        {
          repetitions: 5,
          correctCount: 10,
          wrongCount: 0,
          interval: 30,
          easeFactor: 2.5,
          lastReviewed: BigInt(Date.now()),
          word: { type: 'noun' },
        },
        {
          repetitions: 0,
          correctCount: 2,
          wrongCount: 1,
          interval: 1,
          easeFactor: 2.3,
          lastReviewed: BigInt(Date.now()),
          word: { type: 'verb' },
        },
        {
          repetitions: 0,
          correctCount: 0,
          wrongCount: 0,
          interval: 0,
          easeFactor: 2.5,
          lastReviewed: null,
          word: { type: 'adj' },
        },
      ]);

      // Mock streak and activity to avoid nested complexity in this unit test
      jest.spyOn(service, 'getStreak').mockResolvedValue(5);
      jest.spyOn(service, 'getActivityData').mockResolvedValue([]);

      const stats = await service.getStudyStats(1);

      expect(stats.masteredCount).toBe(1);
      expect(stats.learningCount).toBe(1);
      expect(stats.newCount).toBe(1);
      expect(stats.totalReviewed).toBe(2);
    });
  });

  describe('getStreak', () => {
    it('should return 0 if no reviews exist', async () => {
      mockPrisma.review.findMany.mockResolvedValue([]);
      const streak = await service.getStreak(1);
      expect(streak).toBe(0);
    });

    it('should calculate correct streak for consecutive days', async () => {
      const today = new Date();
      const yesterday = new Date(today.getTime() - 86400000);
      const dayBefore = new Date(today.getTime() - 86400000 * 2);

      mockPrisma.review.findMany.mockResolvedValue([
        { lastReviewed: BigInt(today.getTime()) },
        { lastReviewed: BigInt(yesterday.getTime()) },
        { lastReviewed: BigInt(dayBefore.getTime()) },
      ]);

      const streak = await service.getStreak(1);
      expect(streak).toBe(3);
    });

    it('preserves streak from append-only ReviewLog even when Review.lastReviewed was overwritten', async () => {
      const today = new Date();
      const yesterday = new Date(today.getTime() - 86400000);
      mockPrisma.reviewLog.findMany.mockResolvedValue([
        { reviewedAt: BigInt(today.getTime()) },
        { reviewedAt: BigInt(yesterday.getTime()) },
      ]);

      const streak = await service.getStreak(1);
      expect(streak).toBe(2);
      expect(mockPrisma.review.findMany).not.toHaveBeenCalled();
    });

    it('should return 0 if last review was long ago', async () => {
      const longAgo = new Date(Date.now() - 86400000 * 3);
      mockPrisma.review.findMany.mockResolvedValue([
        { lastReviewed: BigInt(longAgo.getTime()) },
      ]);

      const streak = await service.getStreak(1);
      expect(streak).toBe(0);
    });
  });

  describe('getActivityData', () => {
    it('should group reviews by date correctly', async () => {
      // Use UTC dates to be timezone-independent
      const jan1 = Date.UTC(2025, 0, 1);
      const jan2 = Date.UTC(2025, 0, 2);

      mockPrisma.review.findMany.mockResolvedValue([
        { lastReviewed: BigInt(jan1) },
        { lastReviewed: BigInt(jan1) },
        { lastReviewed: BigInt(jan2) },
      ]);

      const activity = await service.getActivityData(1, 2025, 0);

      const day1 = activity.find((a) => a.date === '2025-01-01');
      const day2 = activity.find((a) => a.date === '2025-01-02');

      expect(day1?.count).toBe(2);
      expect(day2?.count).toBe(1);
    });
  });
});
