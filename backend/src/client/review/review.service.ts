import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ModerationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReviewService {
  constructor(private prisma: PrismaService) {}

  async getDueWords(userId: number, mode?: string, wordId?: number) {
    const now = BigInt(Date.now());

    if (wordId) {
      const reviews = await this.prisma.review.findMany({
        where: {
          wordId,
          word: {
            ownerId: userId,
            moderationStatus: { not: ModerationStatus.REJECTED },
          },
        },
        include: { word: true },
        take: 1,
      });
      return reviews.map((r: any) => this.formatReview(r));
    }

    if (mode === 'weak') {
      const reviews = await this.prisma.review.findMany({
        where: {
          wrongCount: { gt: 0 },
          word: {
            ownerId: userId,
            moderationStatus: { not: ModerationStatus.REJECTED },
          },
        },
        include: { word: true },
        orderBy: [{ wrongCount: 'desc' }, { easeFactor: 'asc' }],
        take: 50,
      });
      return reviews.map((r: any) => this.formatReview(r));
    }

    const reviews = await this.prisma.review.findMany({
      where: {
        nextReview: { lte: now },
        word: {
          ownerId: userId,
          moderationStatus: { not: ModerationStatus.REJECTED },
        },
      },
      include: {
        word: true,
      },
      orderBy: {
        nextReview: 'asc', // Priority to oldest overdue
      },
      take: 100, // Hard limit to prevent RAM exhaustion and payload blowout on massive backlogs
    });

    return reviews.map((r: any) => this.formatReview(r));
  }

  private formatReview(review: any) {
    if (!review) return null;
    const formatted: any = {
      ...review,
      id: Number(review.id),
      wordId: Number(review.wordId),
      createdAt: Number(review.createdAt),
      updatedAt: Number(review.updatedAt),
      lastReviewed: review.lastReviewed ? Number(review.lastReviewed) : null,
      nextReview: review.nextReview ? Number(review.nextReview) : null,
    };

    if (review.word) {
      formatted.word = {
        ...review.word,
        id: Number(review.word.id),
        ownerId: Number(review.word.ownerId || review.word.owner), // Support owner or ownerId
        createdAt: Number(review.word.createdAt),
        updatedAt: Number(review.word.updatedAt),
      };
    }
    return formatted;
  }

  async recordGameSession(userId: number, wordIds: number[]) {
    const verifiedWords = await this.prisma.word.findMany({
      where: { id: { in: [...new Set(wordIds)] }, ownerId: userId },
      select: { id: true },
    });
    const verifiedIds = verifiedWords.map((word) => word.id);
    if (verifiedIds.length === 0) return { count: 0 };

    const now = BigInt(Date.now());
    const updated = await this.prisma.review.updateMany({
      where: {
        wordId: { in: verifiedIds },
        word: { ownerId: userId },
      },
      data: {
        lastReviewed: now,
        updatedAt: now,
      },
    });

    return { count: updated.count };
  }

  async updateSRS(userId: number, reviewId: number, quality: number) {
    return this.prisma.$transaction(async (tx) => {
      const review = await tx.review.findFirst({
        where: { id: reviewId, word: { ownerId: userId } },
        include: { word: true },
      });

      if (!review) throw new NotFoundException('error.review.not_found');

      let { interval, easeFactor, correctCount, wrongCount } = review;

      // SM-2 Logic
      if (quality >= 3) {
        if (correctCount === 0) interval = 1;
        else if (correctCount === 1) interval = 6;
        else interval = Math.round(interval * easeFactor);

        correctCount++;
        easeFactor =
          easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
        if (easeFactor < 1.3) easeFactor = 1.3;
      } else {
        correctCount = 0;
        interval = 1;
        wrongCount++;
      }

      const now = Date.now();
      const nextReview = BigInt(now + interval * 24 * 60 * 60 * 1000);

      const updateResult = await tx.review.updateMany({
        where: { id: reviewId, updatedAt: review.updatedAt },
        data: {
          interval,
          easeFactor,
          correctCount,
          wrongCount,
          nextReview,
          lastReviewed: BigInt(now),
          updatedAt: BigInt(now),
        },
      });

      if (updateResult.count === 0) {
        throw new ConflictException('Review was updated concurrently');
      }

      const updated = await tx.review.findUnique({ where: { id: reviewId } });
      return this.formatReview(updated);
    });
  }

  async resetBulk(userId: number, wordIds: number[]) {
    // 1. Verify all wordIds belong to the user
    const words = await this.prisma.word.findMany({
      where: {
        id: { in: wordIds },
        ownerId: userId,
      },
      select: { id: true },
    });

    const verifiedIds = words.map((w) => w.id);

    if (verifiedIds.length === 0) {
      return { success: true, count: 0 };
    }

    // 2. Start transaction: Reset progress by deleting and recreating fresh SRS records
    return this.prisma.$transaction(async (tx) => {
      // Remove existing review records for these words
      await tx.review.deleteMany({
        where: { wordId: { in: verifiedIds } },
      });

      // Create fresh starting points (due 1h ago to bypass float precision loss)
      await tx.review.createMany({
        data: verifiedIds.map((id) => ({
          wordId: id,
          nextReview: BigInt(Date.now() - 3600000),
          interval: 0,
          easeFactor: 2.5,
          correctCount: 0,
          wrongCount: 0,
        })),
      });

      return { success: true, count: verifiedIds.length };
    });
  }

  async getStudyStats(userId: number, year?: number, month?: number) {
    const [reviews, user, totalWords] = await Promise.all([
      this.prisma.review.findMany({
        where: { word: { ownerId: userId } },
        select: {
          wordId: true,
          interval: true,
          easeFactor: true,
          correctCount: true,
          wrongCount: true,
          lastReviewed: true,
          word: {
            select: { id: true, type: true, word: true, meaningVi: true },
          },
        },
      }),
      this.prisma.user?.findUnique({
        where: { id: userId },
        select: { settings: true },
      }) ?? Promise.resolve(null),
      this.prisma.word.count({ where: { ownerId: userId } }),
    ]);

    const streak = this.computeStreakFromReviews(reviews);
    const weeklyActivity = this.computeActivityDataFromReviews(
      reviews,
      year,
      month,
    );

    let masteredCount = 0;
    let learningCount = 0;
    let newCount = 0;
    let totalCorrect = 0;
    let totalWrong = 0;

    const typesMap = new Map<string, any>();

    reviews.forEach((r: any) => {
      const rawType = (r.word.type || 'other').toLowerCase().trim();
      const aliasMap: Record<string, string> = {
        adjective: 'adj',
        adverb: 'adv',
        'noun phrase': 'noun_phrase',
        'verb phrase': 'verb_phrase',
        'phrasal verb': 'phrasal_verb',
      };
      const type =
        aliasMap[rawType.replace(/-/g, '_')] ||
        aliasMap[rawType] ||
        rawType.replace(/-/g, '_');
      if (!typesMap.has(type)) {
        typesMap.set(type, {
          type,
          total: 0,
          mastered: 0,
          learning: 0,
          new: 0,
        });
      }
      const typeStats = typesMap.get(type);
      typeStats.total++;

      if (r.correctCount >= 4 && r.interval >= 14) {
        masteredCount++;
        typeStats.mastered++;
      } else if (r.correctCount > 0) {
        learningCount++;
        typeStats.learning++;
      } else {
        newCount++;
        typeStats.new++;
      }

      totalCorrect += r.correctCount;
      totalWrong += r.wrongCount;
    });

    const reviewedWords = reviews.filter((r: any) => r.lastReviewed !== null);
    const totalReviewed = reviewedWords.length;
    const totalEaseFactorReviewed = reviewedWords.reduce(
      (sum: number, r: any) => sum + r.easeFactor,
      0,
    );

    const accuracy =
      totalCorrect + totalWrong > 0
        ? Math.round((totalCorrect / (totalCorrect + totalWrong)) * 100)
        : 0;
    const averageEaseFactor =
      totalReviewed > 0 ? totalEaseFactorReviewed / totalReviewed : 0;

    const now = Date.now();
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const currentPeriod = reviews.filter(
      (review) =>
        review.lastReviewed !== null &&
        Number(review.lastReviewed) >= now - weekMs,
    );
    const previousPeriod = reviews.filter(
      (review) =>
        review.lastReviewed !== null &&
        Number(review.lastReviewed) >= now - weekMs * 2 &&
        Number(review.lastReviewed) < now - weekMs,
    );
    const periodAccuracy = (period: typeof reviews): number | null => {
      const correct = period.reduce(
        (sum, review) => sum + review.correctCount,
        0,
      );
      const wrong = period.reduce((sum, review) => sum + review.wrongCount, 0);
      return correct + wrong > 0
        ? Math.round((correct / (correct + wrong)) * 100)
        : null;
    };
    const currentAccuracy = periodAccuracy(currentPeriod);
    const previousAccuracy = periodAccuracy(previousPeriod);
    const nextMilestone =
      [80, 90, 95, 100].find((milestone) => milestone > accuracy) || 100;
    const settings =
      user?.settings && typeof user.settings === 'object'
        ? (user.settings as Record<string, unknown>)
        : {};
    const learningSettings =
      settings.learning && typeof settings.learning === 'object'
        ? (settings.learning as Record<string, unknown>)
        : {};
    const monthlyGoalDays =
      typeof learningSettings.monthlyGoalDays === 'number'
        ? Math.max(
            1,
            Math.min(31, Math.floor(learningSettings.monthlyGoalDays)),
          )
        : 20;
    const accuracyByDay = weeklyActivity.map((activity) => {
      const dayReviews = reviews.filter((review) => {
        if (review.lastReviewed === null) return false;
        return (
          this.formatLocalDate(new Date(Number(review.lastReviewed))) ===
          activity.date
        );
      });
      return { date: activity.date, accuracy: periodAccuracy(dayReviews) ?? 0 };
    });

    const totalTimeSpentMinutes = Math.round(
      ((totalCorrect + totalWrong) * 5) / 60,
    );

    const weakestWords = [...reviews]
      .filter((r) => r.wrongCount > 0)
      .sort((a, b) => b.wrongCount - a.wrongCount)
      .slice(0, 5)
      .map((r: any) => ({
        wordId: Number(r.word?.id ?? r.wordId),
        word: r.word.word,
        meaning: r.word.meaningVi,
        wrongCount: r.wrongCount,
        correctCount: r.correctCount,
        easeFactor: r.easeFactor,
      }));

    return {
      streak,
      weeklyActivity,
      totalWords,
      totalReviewed,
      masteredCount,
      learningCount,
      newCount,
      masteryBreakdown: {
        mastered: masteredCount,
        learning: learningCount,
        new: newCount,
      },
      typesBreakdown: Array.from(typesMap.values()),
      averageEaseFactor,
      accuracy,
      accuracyChange:
        currentAccuracy !== null && previousAccuracy !== null
          ? currentAccuracy - previousAccuracy
          : null,
      previousAccuracy,
      accuracyByDay,
      nextMilestone,
      monthlyGoalDays,
      monthlyStudiedDays: weeklyActivity.filter(
        (activity) => activity.count > 0,
      ).length,
      peerlessEligible: accuracy >= 95 && masteredCount >= 20,
      totalTimeSpentMinutes,
      weakestWords,
      totalSessions: Math.ceil((totalCorrect + totalWrong) / 7),
    };
  }

  async getStreak(userId: number): Promise<number> {
    const reviews = await this.prisma.review.findMany({
      where: {
        word: { ownerId: userId },
        lastReviewed: { not: null },
      },
      select: { lastReviewed: true },
      orderBy: { lastReviewed: 'desc' },
    });

    return this.computeStreakFromReviews(reviews);
  }

  computeStreakFromReviews(
    reviews: Array<{ lastReviewed: bigint | number | null }>,
  ): number {
    const reviewedTimestamps = reviews
      .filter((r) => r.lastReviewed !== null)
      .map((r) => Number(r.lastReviewed))
      .sort((a, b) => b - a);

    if (reviewedTimestamps.length === 0) return 0;

    const uniqueDateKeys = Array.from(
      new Set(
        reviewedTimestamps.map((ts) => this.formatLocalDate(new Date(ts))),
      ),
    );

    const today = new Date();
    const todayKey = this.formatLocalDate(today);
    const yesterday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - 1,
    );
    const yesterdayKey = this.formatLocalDate(yesterday);

    if (uniqueDateKeys[0] !== todayKey && uniqueDateKeys[0] !== yesterdayKey) {
      return 0;
    }

    const dateSet = new Set(uniqueDateKeys);
    const [startYear, startMonth, startDay] = uniqueDateKeys[0]
      .split('-')
      .map(Number);
    const cursor = new Date(startYear, startMonth - 1, startDay);

    let streak = 0;
    while (dateSet.has(this.formatLocalDate(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }

    return streak;
  }

  async getActivityData(
    userId: number,
    year?: number,
    month?: number,
  ): Promise<{ date: string; count: number }[]> {
    const { startDate, endDate } = this.getActivityDateRange(year, month);

    const reviewsInRange = await this.prisma.review.findMany({
      where: {
        word: { ownerId: userId },
        lastReviewed: {
          gte: BigInt(startDate.getTime()),
          lt: BigInt(endDate.getTime()),
        },
      },
      select: { lastReviewed: true },
    });

    return this.computeActivityDataFromReviews(reviewsInRange, year, month);
  }

  private getActivityDateRange(year?: number, month?: number) {
    const targetDate =
      year !== undefined && month !== undefined
        ? new Date(year, month, 1)
        : new Date();

    let startDate: Date;
    let endDate: Date;

    if (year !== undefined && month !== undefined) {
      startDate = new Date(year, month, 1);
      endDate = new Date(year, month + 1, 1);
    } else {
      const dayOfWeek = targetDate.getDay();
      const diffToMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      startDate = new Date(targetDate);
      startDate.setDate(targetDate.getDate() - diffToMon);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(startDate.getTime() + 7 * 86400000);
    }

    return { startDate, endDate };
  }

  private computeActivityDataFromReviews(
    reviews: Array<{ lastReviewed: bigint | number | null }>,
    year?: number,
    month?: number,
  ): { date: string; count: number }[] {
    const { startDate, endDate } = this.getActivityDateRange(year, month);
    const startMs = startDate.getTime();
    const endMs = endDate.getTime();

    const daysCount = Math.round((endMs - startMs) / 86400000);
    const activityDays = Array.from({ length: daysCount }).map((_, i) => {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      return d;
    });

    const countsMap = new Map<string, number>();
    reviews.forEach((r) => {
      if (r.lastReviewed === null) return;
      const ts = Number(r.lastReviewed);
      if (ts < startMs || ts >= endMs) return;
      const dateStr = this.formatLocalDate(new Date(ts));
      countsMap.set(dateStr, (countsMap.get(dateStr) || 0) + 1);
    });

    return activityDays.map((d: Date) => {
      const dateStr = this.formatLocalDate(d);
      return {
        date: dateStr,
        count: countsMap.get(dateStr) || 0,
      };
    });
  }

  private formatLocalDate(d: Date): string {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
