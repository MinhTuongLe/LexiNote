import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ModerationFlagReason, ModerationStatus, Prisma } from '@prisma/client';
import { ImportWordsDto } from './dto/import-words.dto';
import { normalizeWordType } from '../analytics/cluster.utils';

import { CreateDashboardWordDto } from './dto/update-word.dto';

export interface WordActor {
  id?: number;
  email?: string;
  ipAddress?: string;
}

@Injectable()
export class DashboardWordsService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  private buildActorFields(actor?: WordActor) {
    if (!actor) return {};
    return {
      ...(actor.id !== undefined && { actorId: actor.id }),
      ...(actor.email && { actorEmail: actor.email }),
      ...(actor.ipAddress && { ipAddress: actor.ipAddress }),
    };
  }

  private buildWordTypeFilter(type: string): string | Prisma.StringFilter {
    const trimmed = type.trim();
    const normalized = normalizeWordType(trimmed);
    const aliasMap: Record<string, string[]> = {
      noun: ['noun', 'n'],
      verb: ['verb', 'v'],
      adjective: ['adjective', 'adj'],
      adverb: ['adverb', 'adv'],
      preposition: ['preposition', 'prep'],
      conjunction: ['conjunction', 'conj'],
      interjection: ['interjection', 'interj'],
      pronoun: ['pronoun', 'pron'],
      phrasal_verb: ['phrasal_verb', 'phrasal verb', 'phrasal-verb'],
      noun_phrase: ['noun_phrase', 'noun phrase', 'noun-phrase'],
      verb_phrase: ['verb_phrase', 'verb phrase', 'verb-phrase'],
    };
    const variants = aliasMap[normalized];
    if (variants) {
      return {
        in: Array.from(new Set([trimmed, normalized, ...variants])),
        mode: 'insensitive',
      };
    }
    return { equals: trimmed, mode: 'insensitive' };
  }

  async createWord(
    defaultOwnerId: number,
    dto: CreateDashboardWordDto,
    actor?: WordActor,
  ) {
    const targetOwnerId = dto.ownerId ?? defaultOwnerId;
    const owner = await this.prisma.user.findUnique({
      where: { id: targetOwnerId },
      select: { id: true },
    });
    if (!owner) {
      throw new NotFoundException(`Owner user #${targetOwnerId} not found`);
    }

    try {
      const created = await this.prisma.word.create({
        data: {
          word: dto.word.trim(),
          meaningVi: dto.meaningVi.trim(),
          type: dto.type?.trim() || 'noun',
          example: dto.example?.trim() || null,
          phonetic: dto.phonetic?.trim() || null,
          audioUrl: dto.audioUrl?.trim() || null,
          ownerId: targetOwnerId,
          moderationStatus: ModerationStatus.APPROVED,
          reviews: {
            create: {
              nextReview: BigInt(Date.now()),
              interval: 0,
              easeFactor: 2.5,
            },
          },
        },
        include: {
          owner: { select: { id: true, fullName: true, email: true } },
          relations: true,
          reviews: true,
        },
      });

      await this.auditService.logAction({
        ...this.buildActorFields(actor),
        action: 'WORD_CREATE',
        targetType: 'WORD',
        targetId: String(created.id),
        details: { word: created.word, ownerId: targetOwnerId },
      });

      return {
        ...created,
        createdAt: created.createdAt.toString(),
        updatedAt: created.updatedAt.toString(),
      };
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          `Word "${dto.word.trim()}" already exists for user #${targetOwnerId}.`,
        );
      }
      throw error;
    }
  }

  async getAllWords(
    page = 1,
    limit = 20,
    search?: string,
    type?: string,
    ownerId?: number,
    moderationStatus?: ModerationStatus,
  ) {
    const skip = (page - 1) * limit;
    const where: Prisma.WordWhereInput = {};

    if (search) {
      where.OR = [
        { word: { contains: search, mode: 'insensitive' } },
        { meaningVi: { contains: search, mode: 'insensitive' } },
        { example: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (type) {
      where.type = this.buildWordTypeFilter(type);
    }

    if (ownerId) {
      where.ownerId = ownerId;
    }

    if (moderationStatus) {
      where.moderationStatus = moderationStatus;
    }

    const [words, total] = await Promise.all([
      this.prisma.word.findMany({
        where,
        skip,
        take: limit,
        include: {
          owner: {
            select: { id: true, fullName: true, email: true },
          },
          reviews: {
            select: {
              id: true,
              wordId: true,
              interval: true,
              easeFactor: true,
              correctCount: true,
              wrongCount: true,
              lastReviewed: true,
              nextReview: true,
              createdAt: true,
              updatedAt: true,
            },
          },
          relations: {
            select: {
              id: true,
              wordId: true,
              type: true,
              value: true,
              createdAt: true,
              updatedAt: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.word.count({ where }),
    ]);

    return {
      data: words.map((w) => ({
        ...w,
        createdAt: w.createdAt.toString(),
        updatedAt: w.updatedAt.toString(),
        relations: (w.relations || []).map((rel) => ({
          ...rel,
          createdAt: rel.createdAt.toString(),
          updatedAt: rel.updatedAt.toString(),
        })),
        reviews: w.reviews.map((r) => ({
          ...r,
          lastReviewed: r.lastReviewed ? r.lastReviewed.toString() : null,
          nextReview: r.nextReview.toString(),
          createdAt: r.createdAt.toString(),
          updatedAt: r.updatedAt.toString(),
        })),
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async resetWordSrs(
    wordId: number,
    actorId?: number,
    actorEmail?: string,
    ipAddress?: string,
  ) {
    const word = await this.prisma.word.findUnique({
      where: { id: wordId },
      select: { id: true, word: true },
    });
    if (!word) throw new NotFoundException(`Word with ID ${wordId} not found`);

    const resetAt = BigInt(Date.now());
    const review = await this.prisma.review.upsert({
      where: { wordId },
      create: {
        wordId,
        interval: 0,
        easeFactor: 2.5,
        repetitions: 0,
        correctCount: 0,
        wrongCount: 0,
        lastReviewed: null,
        nextReview: resetAt,
        updatedAt: resetAt,
      },
      update: {
        interval: 0,
        easeFactor: 2.5,
        repetitions: 0,
        correctCount: 0,
        wrongCount: 0,
        lastReviewed: null,
        nextReview: resetAt,
        updatedAt: resetAt,
      },
    });

    await this.auditService.logAction({
      actorId,
      actorEmail,
      ...(ipAddress && { ipAddress }),
      action: 'WORD_RESET_SRS',
      targetType: 'Word',
      targetId: String(wordId),
      details: { wordId, word: word.word },
    });

    return {
      success: true,
      message: `SRS progress reset successfully for word #${wordId}`,
      review: {
        wordId: review.wordId,
        interval: review.interval,
        easeFactor: review.easeFactor,
        correctCount: review.correctCount,
        wrongCount: review.wrongCount,
        lastReviewed: review.lastReviewed
          ? review.lastReviewed.toString()
          : null,
        nextReview: review.nextReview.toString(),
      },
    };
  }

  async getDistinctWordTypes(): Promise<string[]> {
    const types = await this.prisma.word.findMany({
      select: { type: true },
      distinct: ['type'],
    });

    return Array.from(
      new Set(
        types
          .map(({ type }) => type?.trim())
          .filter((t): t is string => Boolean(t))
          .map((t) => normalizeWordType(t))
          .filter(Boolean),
      ),
    ).sort((first, second) => first.localeCompare(second));
  }

  async importWords(ownerId: number, dto: ImportWordsDto, actor?: WordActor) {
    const parsedWords = dto.rawWords
      .split(/[,;\r\n]+/)
      .map((word) => word.trim())
      .filter(Boolean);
    const words = [...new Set(parsedWords)];
    if (words.length === 0) {
      throw new BadRequestException('rawWords must contain at least one word');
    }
    const duplicateCount = parsedWords.length - words.length;
    const existing = await this.prisma.word.findMany({
      where: { ownerId, word: { in: words } },
      select: { word: true },
    });
    const existingWords = new Set(existing.map((word) => word.word));
    const wordsToInsert = words.filter((word) => !existingWords.has(word));
    const importedWords: { id: number; word: string }[] =
      wordsToInsert.length > 0
        ? await this.prisma.$transaction(async (tx) => {
            const created = await tx.word.createManyAndReturn({
              data: wordsToInsert.map((word) => ({
                word,
                meaningVi: '',
                type: dto.type?.trim() || 'noun',
                ownerId,
                moderationStatus: ModerationStatus.PENDING,
                flagReason: ModerationFlagReason.MISSING_EXAMPLE,
              })),
              skipDuplicates: true,
              select: { id: true, word: true },
            });

            if (created.length > 0) {
              await tx.review.createMany({
                data: created.map(({ id }) => ({
                  wordId: id,
                  nextReview: BigInt(Date.now()),
                  interval: 0,
                  easeFactor: 2.5,
                })),
                skipDuplicates: true,
              });
            }

            return created;
          })
        : [];

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'WORD_IMPORT',
      targetType: 'WORD',
      details: {
        ownerId,
        importedCount: importedWords.length,
        skippedCount: duplicateCount + words.length - importedWords.length,
        autoEnrichRequested: dto.autoEnrich === true,
      },
    });

    return {
      success: true,
      importedCount: importedWords.length,
      skippedCount: duplicateCount + words.length - importedWords.length,
      importedWords,
    };
  }

  async exportWords(
    search?: string,
    type?: string,
    ownerId?: number,
    moderationStatus?: ModerationStatus,
  ) {
    const where: Prisma.WordWhereInput = {};
    if (search) {
      where.OR = [
        { word: { contains: search, mode: 'insensitive' } },
        { meaningVi: { contains: search, mode: 'insensitive' } },
        { example: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (type) where.type = this.buildWordTypeFilter(type);
    if (ownerId) where.ownerId = ownerId;
    if (moderationStatus) where.moderationStatus = moderationStatus;

    const words = await this.prisma.word.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 10_000,
      select: {
        id: true,
        word: true,
        meaningVi: true,
        example: true,
        type: true,
        phonetic: true,
        audioUrl: true,
        moderationStatus: true,
        flagReason: true,
        rejectReason: true,
        createdAt: true,
        owner: { select: { id: true, fullName: true, email: true } },
      },
    });

    return words.map((word) => ({
      id: word.id,
      word: word.word,
      meaningVi: word.meaningVi,
      example: word.example,
      type: word.type,
      phonetic: word.phonetic,
      audioUrl: word.audioUrl,
      moderationStatus: word.moderationStatus,
      flagReason: word.flagReason,
      rejectReason: word.rejectReason,
      createdAt: new Date(Number(word.createdAt)).toISOString(),
      ownerId: word.owner.id,
      ownerName: word.owner.fullName,
      ownerEmail: word.owner.email,
    }));
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }

  async deleteWord(id: number, actor?: WordActor) {
    const word = await this.prisma.word.findUnique({ where: { id } });
    if (!word) {
      throw new NotFoundException('Word not found');
    }

    const deleted = await this.prisma.$transaction(async (tx) => {
      await tx.archive.create({
        data: {
          fromModel: 'Word',
          originalRecord: {
            ...word,
            createdAt: word.createdAt.toString(),
            updatedAt: word.updatedAt.toString(),
          } as unknown as Prisma.InputJsonValue,
          originalRecordId: { id },
          createdAt: BigInt(Date.now()),
        },
      });

      await tx.review.deleteMany({ where: { wordId: id } });
      await tx.wordRelation.deleteMany({ where: { wordId: id } });

      return tx.word.delete({
        where: { id },
      });
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'WORD_DELETE',
      targetType: 'WORD',
      targetId: String(id),
      details: { word: word.word, meaningVi: word.meaningVi },
    });

    return deleted;
  }

  async updateWord(
    id: number,
    data: {
      word?: string;
      meaningVi?: string;
      type?: string;
      example?: string;
      phonetic?: string;
      audioUrl?: string;
    },
    actor?: WordActor,
  ) {
    const updated = await this.prisma.word.update({
      where: { id },
      data: {
        ...(data.word !== undefined && { word: data.word.trim() }),
        ...(data.meaningVi !== undefined && { meaningVi: data.meaningVi }),
        ...(data.type !== undefined && { type: data.type }),
        ...(data.example !== undefined && {
          example: data.example.trim() || null,
        }),
        ...(data.phonetic !== undefined && {
          phonetic: data.phonetic.trim() || null,
        }),
        ...(data.audioUrl !== undefined && {
          audioUrl: data.audioUrl.trim() || null,
        }),
        updatedAt: BigInt(Date.now()),
      },
      include: {
        relations: true,
      },
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'WORD_UPDATE',
      targetType: 'WORD',
      targetId: String(id),
      details: data as Record<string, unknown>,
    });

    return updated;
  }

  async transferOwnership(
    wordId: number,
    newOwnerId: number,
    actor?: WordActor,
  ) {
    const [word, newOwner] = await Promise.all([
      this.prisma.word.findUnique({
        where: { id: wordId },
        select: { id: true, word: true, ownerId: true },
      }),
      this.prisma.user.findUnique({
        where: { id: newOwnerId },
        select: { id: true, fullName: true, email: true },
      }),
    ]);

    if (!word) throw new NotFoundException(`Word with ID ${wordId} not found`);
    if (!newOwner) {
      throw new NotFoundException(`User with ID ${newOwnerId} not found`);
    }
    if (word.ownerId === newOwnerId) {
      throw new ConflictException('Word is already owned by this user');
    }

    try {
      await this.prisma.word.update({
        where: { id: wordId },
        data: { ownerId: newOwnerId, updatedAt: BigInt(Date.now()) },
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          'The target user already owns a word with the same spelling',
        );
      }
      throw error;
    }

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'WORD_TRANSFER_OWNERSHIP',
      targetType: 'WORD',
      targetId: String(wordId),
      details: {
        word: word.word,
        previousOwnerId: word.ownerId,
        newOwnerId,
      },
    });

    return {
      success: true,
      message: 'Word ownership transferred successfully',
      wordId,
      previousOwnerId: word.ownerId,
      newOwner,
    };
  }

  async addRelation(
    wordId: number,
    type: string,
    value: string,
    actor?: WordActor,
  ) {
    const word = await this.prisma.word.findUnique({
      where: { id: wordId },
      select: { id: true },
    });
    if (!word) {
      throw new NotFoundException(`Word with ID ${wordId} not found`);
    }

    const now = BigInt(Date.now());
    const relation = await this.prisma.$transaction(async (tx) => {
      const created = await tx.wordRelation.create({
        data: {
          wordId,
          type,
          value,
          createdAt: now,
          updatedAt: now,
        },
      });
      await tx.word.update({
        where: { id: wordId },
        data: { updatedAt: now },
      });
      return created;
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'WORD_RELATION_CREATE',
      targetType: 'WORD_RELATION',
      targetId: String(relation.id),
      details: { wordId, type, value },
    });

    return {
      ...relation,
      createdAt: relation.createdAt.toString(),
      updatedAt: relation.updatedAt.toString(),
    };
  }

  async deleteRelation(relationId: number, actor?: WordActor) {
    const existing = await this.prisma.wordRelation.findUnique({
      where: { id: relationId },
    });
    if (!existing) {
      throw new NotFoundException(
        `Word relation with ID ${relationId} not found`,
      );
    }

    const relation = await this.prisma.$transaction(async (tx) => {
      const deleted = await tx.wordRelation.delete({
        where: { id: relationId },
      });
      await tx.word.update({
        where: { id: existing.wordId },
        data: { updatedAt: BigInt(Date.now()) },
      });
      return deleted;
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'WORD_RELATION_DELETE',
      targetType: 'WORD_RELATION',
      targetId: String(relationId),
      details: {
        wordId: relation.wordId,
        type: relation.type,
        value: relation.value,
      },
    });

    return relation;
  }
}
