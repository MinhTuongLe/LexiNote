import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ModerationStatus, Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

export interface AuditActor {
  id?: number;
  email?: string;
  ipAddress?: string;
}

export interface CreateAuditLogDto {
  actorId?: number;
  actorEmail?: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
}

interface ArchivedWordPayload {
  word: string;
  meaningVi: string;
  example?: string;
  type?: string;
  phonetic?: string;
  audioUrl?: string;
  moderationStatus?: ModerationStatus;
  ownerId: number;
}

interface ArchivedUserPayload {
  email: string;
  password?: string;
  fullName: string;
  avatar?: string;
  role?: Prisma.UserCreateInput['role'];
  isActive?: boolean;
  isEmailVerified?: boolean;
}

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  private buildActorFields(actor?: AuditActor) {
    if (!actor) return {};
    return {
      ...(actor.id !== undefined && { actorId: actor.id }),
      ...(actor.email && { actorEmail: actor.email }),
      ...(actor.ipAddress && { ipAddress: actor.ipAddress }),
    };
  }

  async logAction(dto: CreateAuditLogDto) {
    try {
      return await this.prisma.auditLog.create({
        data: {
          actorId: dto.actorId,
          actorEmail: dto.actorEmail,
          action: dto.action,
          targetType: dto.targetType,
          targetId: dto.targetId ? String(dto.targetId) : null,
          details: (dto.details as Prisma.InputJsonValue) ?? {},
          ipAddress: dto.ipAddress || '127.0.0.1',
        },
      });
    } catch (e) {
      console.error('Failed to log audit event:', e);
    }
  }

  async getAuditLogs(
    page = 1,
    limit = 20,
    search?: string,
    action?: string,
    targetType?: string,
    startDate?: string,
    endDate?: string,
  ) {
    const skip = (page - 1) * limit;
    const where: Prisma.AuditLogWhereInput = {};

    if (search) {
      where.OR = [
        { actorEmail: { contains: search, mode: 'insensitive' } },
        { action: { contains: search, mode: 'insensitive' } },
        { targetId: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (action && action !== 'ALL') {
      where.action = action;
    }

    if (targetType && targetType !== 'ALL') {
      where.targetType = { equals: targetType, mode: 'insensitive' };
    }

    if (startDate || endDate) {
      const createdAtFilter: Prisma.BigIntFilter = {};
      if (startDate) {
        const startMs = new Date(`${startDate}T00:00:00.000Z`).getTime();
        if (!Number.isNaN(startMs)) createdAtFilter.gte = BigInt(startMs);
      }
      if (endDate) {
        const endMs = new Date(`${endDate}T23:59:59.999Z`).getTime();
        if (!Number.isNaN(endMs)) createdAtFilter.lte = BigInt(endMs);
      }
      if (Object.keys(createdAtFilter).length > 0) {
        where.createdAt = createdAtFilter;
      }
    }

    try {
      const [logs, total] = await Promise.all([
        this.prisma.auditLog.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.auditLog.count({ where }),
      ]);

      return {
        data: logs.map((l) => ({
          ...l,
          createdAt: l.createdAt
            ? l.createdAt.toString()
            : Date.now().toString(),
        })),
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch {
      // Fallback empty if table query fails
    }

    return {
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    };
  }

  async exportAuditLogs(search?: string, action?: string, targetType?: string) {
    const where: Prisma.AuditLogWhereInput = {};
    if (search) {
      where.OR = [
        { actorEmail: { contains: search, mode: 'insensitive' } },
        { action: { contains: search, mode: 'insensitive' } },
        { targetId: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (action && action !== 'ALL') where.action = action;
    if (targetType && targetType !== 'ALL') {
      where.targetType = { equals: targetType, mode: 'insensitive' };
    }

    const logs = await this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return logs.map((log) => ({
      id: log.id,
      actorId: log.actorId,
      actorEmail: log.actorEmail,
      action: log.action,
      targetType: log.targetType,
      targetId: log.targetId,
      details: log.details,
      ipAddress: log.ipAddress,
      createdAt: log.createdAt
        ? new Date(Number(log.createdAt)).toISOString()
        : null,
    }));
  }

  async exportArchiveLogs() {
    const archives = await this.prisma.archive.findMany({
      orderBy: { id: 'desc' },
    });

    return archives.map((archive) => ({
      id: archive.id,
      fromModel: archive.fromModel,
      originalRecordId: archive.originalRecordId,
      originalRecord: archive.originalRecord,
      createdAt: archive.createdAt ? archive.createdAt.toString() : null,
    }));
  }

  async getArchiveLogs(page = 1, limit = 20, search?: string, model?: string) {
    const where: Prisma.archiveWhereInput = {};
    if (model && model !== 'ALL') {
      where.fromModel = { equals: model, mode: 'insensitive' };
    }

    if (search && search.trim()) {
      const normalized = search.trim().toLowerCase();
      const all = await this.prisma.archive.findMany({
        where,
        orderBy: { id: 'desc' },
      });
      const filtered = all.filter((item) => {
        const recordText = JSON.stringify(
          item.originalRecord ?? '',
        ).toLowerCase();
        const idText = String(item.id);
        const modelText = (item.fromModel || '').toLowerCase();
        return (
          recordText.includes(normalized) ||
          idText.includes(normalized) ||
          modelText.includes(normalized)
        );
      });
      const total = filtered.length;
      const start = (page - 1) * limit;
      const sliced = filtered.slice(start, start + limit);
      return {
        data: sliced.map((a) => ({
          ...a,
          createdAt: a.createdAt ? a.createdAt.toString() : null,
        })),
        meta: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    }

    const skip = (page - 1) * limit;
    const [archives, total] = await Promise.all([
      this.prisma.archive.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'desc' },
      }),
      this.prisma.archive.count({ where }),
    ]);

    return {
      data: archives.map((a) => ({
        ...a,
        createdAt: a.createdAt ? a.createdAt.toString() : null,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async restoreArchiveRecord(archiveId: number, actor?: AuditActor) {
    const record = await this.prisma.archive.findUnique({
      where: { id: archiveId },
    });
    if (!record || !record.originalRecord) {
      throw new NotFoundException(`Archive record #${archiveId} not found`);
    }

    const rawData = record.originalRecord;
    const model = record.fromModel;
    let temporaryPassword: string | undefined;

    if (model === 'Word') {
      const wordData = rawData as unknown as ArchivedWordPayload;
      const owner = await this.prisma.user.findUnique({
        where: { id: wordData.ownerId },
        select: { id: true },
      });
      if (!owner) {
        throw new BadRequestException(
          `Cannot restore word "${wordData.word}" because original owner #${wordData.ownerId} no longer exists.`,
        );
      }

      try {
        await this.prisma.$transaction(async (tx) => {
          const restoredWord = await tx.word.create({
            data: {
              word: wordData.word,
              meaningVi: wordData.meaningVi || '',
              example: wordData.example ?? null,
              type: wordData.type || 'noun',
              phonetic: wordData.phonetic ?? null,
              audioUrl: wordData.audioUrl ?? null,
              moderationStatus:
                wordData.moderationStatus || ModerationStatus.APPROVED,
              ownerId: wordData.ownerId,
            },
          });
          await tx.review.create({
            data: {
              wordId: restoredWord.id,
              nextReview: BigInt(Date.now()),
              interval: 0,
              easeFactor: 2.5,
            },
          });
          await tx.archive.delete({ where: { id: archiveId } });
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException(
            `Word "${wordData.word}" already exists for owner #${wordData.ownerId}.`,
          );
        }
        throw error;
      }
    } else if (model === 'User') {
      const userData = rawData as unknown as ArchivedUserPayload;
      temporaryPassword = crypto.randomBytes(12).toString('base64url');
      const restoredPassword = await bcrypt.hash(temporaryPassword, 10);
      try {
        await this.prisma.$transaction(async (tx) => {
          await tx.user.create({
            data: {
              email: userData.email.toLowerCase().trim(),
              password: restoredPassword,
              fullName: userData.fullName,
              avatar: userData.avatar,
              role: userData.role || 'MEMBER',
              isActive: userData.isActive ?? true,
              isEmailVerified: userData.isEmailVerified ?? true,
            },
          });
          await tx.archive.delete({ where: { id: archiveId } });
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException(
            `A user with email "${userData.email}" already exists.`,
          );
        }
        throw error;
      }
    } else {
      throw new BadRequestException(
        `Restoring archived model "${model || 'unknown'}" is not supported. Archive entry was preserved.`,
      );
    }

    await this.logAction({
      ...this.buildActorFields(actor),
      action: 'ARCHIVE_RESTORE',
      targetType: model.toUpperCase(),
      targetId: String(archiveId),
      details: {
        fromModel: model,
        originalRecord: rawData as Record<string, unknown>,
      },
    });

    return {
      success: true,
      restoredModel: model,
      ...(temporaryPassword && { temporaryPassword }),
    };
  }

  async deleteArchiveRecord(archiveId: number, actor?: AuditActor) {
    const deleted = await this.prisma.archive.delete({
      where: { id: archiveId },
    });
    await this.logAction({
      ...this.buildActorFields(actor),
      action: 'ARCHIVE_PERMANENT_DELETE',
      targetType: 'ARCHIVE',
      targetId: String(archiveId),
    });
    return deleted;
  }
}
