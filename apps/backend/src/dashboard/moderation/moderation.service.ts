import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ModerationStatus, Prisma } from '@prisma/client';
import { MailService } from '../../common/mail/mail.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ModerationQueryDto } from './dto/moderation-query.dto';

export interface ModerationActor {
  id?: number;
  email?: string;
  ipAddress?: string;
}

@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly mailService: MailService,
  ) {}

  private buildActorFields(actor?: ModerationActor) {
    if (!actor) return {};
    return {
      ...(actor.id !== undefined && { actorId: actor.id }),
      ...(actor.email && { actorEmail: actor.email }),
      ...(actor.ipAddress && { ipAddress: actor.ipAddress }),
    };
  }

  async getPending(query: ModerationQueryDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const where: Prisma.WordWhereInput = {
      moderationStatus: query.status || ModerationStatus.PENDING,
    };

    if (query.reason && query.reason !== 'ALL') {
      where.flagReason = query.reason;
    }

    if (query.search) {
      where.OR = [
        { word: { contains: query.search, mode: 'insensitive' } },
        { meaningVi: { contains: query.search, mode: 'insensitive' } },
        {
          owner: { fullName: { contains: query.search, mode: 'insensitive' } },
        },
      ];
    }

    const [words, total] = await Promise.all([
      this.prisma.word.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          word: true,
          meaningVi: true,
          type: true,
          example: true,
          phonetic: true,
          audioUrl: true,
          ownerId: true,
          moderationStatus: true,
          flagReason: true,
          rejectReason: true,
          createdAt: true,
          owner: { select: { id: true, fullName: true, email: true } },
        },
      }),
      this.prisma.word.count({ where }),
    ]);

    return {
      data: words.map((word) => ({
        ...word,
        createdAt: new Date(Number(word.createdAt)).toISOString(),
      })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async approve(id: number, actor?: ModerationActor) {
    const word = await this.prisma.word.findUnique({ where: { id } });
    if (!word) throw new NotFoundException(`Word with ID ${id} not found`);

    await this.prisma.word.update({
      where: { id },
      data: {
        moderationStatus: ModerationStatus.APPROVED,
        flagReason: null,
        rejectReason: null,
      },
    });
    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'WORD_APPROVE',
      targetType: 'WORD',
      targetId: String(id),
      details: { word: word.word, previousFlagReason: word.flagReason },
    });

    return { success: true, message: 'Word approved successfully', wordId: id };
  }

  async batchApprove(wordIds: number[], actor?: ModerationActor) {
    const result = await this.prisma.word.updateMany({
      where: {
        id: { in: wordIds },
        moderationStatus: {
          in: [
            ModerationStatus.PENDING,
            ModerationStatus.NEEDS_EDIT,
            ModerationStatus.REJECTED,
          ],
        },
      },
      data: {
        moderationStatus: ModerationStatus.APPROVED,
        flagReason: null,
        rejectReason: null,
      },
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'WORD_BATCH_APPROVE',
      targetType: 'WORD',
      details: { wordIds, approvedCount: result.count },
    });

    return { success: true, approvedCount: result.count };
  }

  async batchReject(
    wordIds: number[],
    reason: string,
    actor?: ModerationActor,
  ) {
    const normalizedReason = reason.trim();
    if (!normalizedReason) {
      throw new BadRequestException('reason must not be empty');
    }

    const result = await this.prisma.word.updateMany({
      where: {
        id: { in: wordIds },
        moderationStatus: {
          in: [ModerationStatus.PENDING, ModerationStatus.NEEDS_EDIT],
        },
      },
      data: {
        moderationStatus: ModerationStatus.REJECTED,
        rejectReason: normalizedReason,
      },
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'WORD_MODERATION_REJECT',
      targetType: 'WORD',
      details: {
        wordIds,
        rejectedCount: result.count,
        reason: normalizedReason,
      },
    });

    return { success: true, rejectedCount: result.count };
  }

  async reject(id: number, reason: string, actor?: ModerationActor) {
    const normalizedReason = reason.trim();
    if (!normalizedReason) {
      throw new BadRequestException('reason must not be empty');
    }

    const word = await this.prisma.word.findUnique({
      where: { id },
      include: { owner: { select: { email: true, fullName: true } } },
    });
    if (!word) throw new NotFoundException(`Word with ID ${id} not found`);

    await this.prisma.word.update({
      where: { id },
      data: {
        moderationStatus: ModerationStatus.REJECTED,
        rejectReason: normalizedReason,
      },
    });
    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'WORD_MODERATION_REJECT',
      targetType: 'WORD',
      targetId: String(id),
      details: { reason: normalizedReason },
    });
    await this.mailService.sendWordModerationNotification(
      word.owner.email,
      word.owner.fullName,
      'REJECTED',
      normalizedReason,
    );

    return {
      success: true,
      message: 'Word rejected successfully',
      wordId: id,
      moderationStatus: ModerationStatus.REJECTED,
      rejectReason: normalizedReason,
    };
  }

  async requestEdit(id: number, note: string, actor?: ModerationActor) {
    const normalizedNote = note.trim();
    if (!normalizedNote) {
      throw new BadRequestException('note must not be empty');
    }

    const word = await this.prisma.word.findUnique({
      where: { id },
      include: { owner: { select: { email: true, fullName: true } } },
    });
    if (!word) throw new NotFoundException(`Word with ID ${id} not found`);

    await this.prisma.word.update({
      where: { id },
      data: {
        moderationStatus: ModerationStatus.NEEDS_EDIT,
        rejectReason: normalizedNote,
      },
    });
    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'WORD_MODERATION_REQUEST_EDIT',
      targetType: 'WORD',
      targetId: String(id),
      details: { note: normalizedNote },
    });
    await this.mailService.sendWordModerationNotification(
      word.owner.email,
      word.owner.fullName,
      'NEEDS_EDIT',
      normalizedNote,
    );

    return {
      success: true,
      message: 'Word edit requested successfully',
      wordId: id,
      moderationStatus: ModerationStatus.NEEDS_EDIT,
      rejectReason: normalizedNote,
    };
  }
}
