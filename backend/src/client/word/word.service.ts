import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma, ModerationStatus } from '@prisma/client';
import { SettingsService } from '../settings/settings.service';
import { ReviewService } from '../review/review.service';

@Injectable()
export class WordService {
  constructor(
    private prisma: PrismaService,
    private settingsService: SettingsService,
    private reviewService: ReviewService,
  ) {}

  extractVocabulary(text: string, maxWords = 10) {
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

    return {
      success: true,
      words: candidates.map((candidate) => {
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
      }),
    };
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

  async create(userId: number, data: any) {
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

  private formatWord(word: any) {
    if (!word) return null;
    return {
      ...word,
      id: Number(word.id),
      ownerId: Number(word.ownerId),
      createdAt: Number(word.createdAt),
      updatedAt: Number(word.updatedAt),
      relations: word.relations?.map((rel: any) => ({
        ...rel,
        id: Number(rel.id),
        wordId: Number(rel.wordId),
        createdAt: Number(rel.createdAt),
        updatedAt: Number(rel.updatedAt),
      })),
      reviews: word.reviews?.map((rev: any) => ({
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

  async update(userId: number, id: number, data: any) {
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

    const updateData: any = {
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

    const formattedRecentWords = recentWords.map((w: any) => {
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
        relations: w.relations.map((rel: any) => ({
          ...rel,
          createdAt: Number(rel.createdAt),
          updatedAt: Number(rel.updatedAt),
        })),
        reviews: w.reviews.map((rev: any) => ({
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
