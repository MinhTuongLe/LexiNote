import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { MailService } from '../../common/mail/mail.service';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

const SAFE_USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  avatar: true,
  role: true,
  isActive: true,
  isEmailVerified: true,
  status: true,
  banReason: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export interface ManagementActor {
  id?: number;
  email?: string;
  ipAddress?: string;
}

export interface UserListOptions {
  role?: Role;
  status?: 'active' | 'inactive' | 'banned';
  isEmailVerified?: boolean;
  sortBy?: 'createdAt' | 'fullName' | 'wordCount';
  sortOrder?: 'asc' | 'desc';
}

@Injectable()
export class ManagementService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private mailService: MailService,
  ) {}

  private buildActorFields(actor?: ManagementActor) {
    if (!actor) return {};
    return {
      ...(actor.id !== undefined && { actorId: actor.id }),
      ...(actor.email && { actorEmail: actor.email }),
      ...(actor.ipAddress && { ipAddress: actor.ipAddress }),
    };
  }

  private assertNotSelf(targetUserId: number, actor?: ManagementActor) {
    if (actor?.id !== undefined && actor.id === targetUserId) {
      throw new BadRequestException(
        'You cannot perform this action on your own administrator account.',
      );
    }
  }

  async getAllUsers(
    page = 1,
    limit = 10,
    search?: string,
    isActive?: boolean,
    options?: UserListOptions,
  ) {
    const skip = (page - 1) * limit;
    const where: Prisma.UserWhereInput = {};

    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { fullName: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (options?.status === 'banned') {
      where.status = 'banned';
    } else if (options?.status === 'active') {
      where.isActive = true;
      where.NOT = { status: 'banned' };
    } else if (options?.status === 'inactive') {
      where.isActive = false;
      where.NOT = { status: 'banned' };
    } else if (isActive !== undefined) {
      where.isActive = isActive;
    }

    if (options?.role) {
      where.role = options.role;
    }

    if (options?.isEmailVerified !== undefined) {
      where.isEmailVerified = options.isEmailVerified;
    }

    const orderDir = options?.sortOrder === 'asc' ? 'asc' : 'desc';
    let orderBy: Prisma.UserOrderByWithRelationInput = { createdAt: orderDir };
    if (options?.sortBy === 'fullName') {
      orderBy = { fullName: orderDir };
    } else if (options?.sortBy === 'wordCount') {
      orderBy = { words: { _count: orderDir } };
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
          status: true,
          banReason: true,
          isEmailVerified: true,
          createdAt: true,
          avatar: true,
          _count: {
            select: { words: true },
          },
        },
        orderBy,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: users.map((u) => ({
        ...u,
        createdAt: u.createdAt.toString(),
        wordCount: u._count.words,
        _count: undefined,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async exportUsers(
    isActive?: boolean,
    role?: Role,
    search?: string,
    options?: {
      status?: 'active' | 'inactive' | 'banned';
      isEmailVerified?: boolean;
    },
  ) {
    const where: Prisma.UserWhereInput = {};
    if (options?.status === 'banned') {
      where.status = 'banned';
    } else if (options?.status === 'active') {
      where.isActive = true;
      where.NOT = { status: 'banned' };
    } else if (options?.status === 'inactive') {
      where.isActive = false;
      where.NOT = { status: 'banned' };
    } else if (isActive !== undefined) {
      where.isActive = isActive;
    }
    if (role) where.role = role;
    if (options?.isEmailVerified !== undefined) {
      where.isEmailVerified = options.isEmailVerified;
    }
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const users = await this.prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 10_000,
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        status: true,
        banReason: true,
        isEmailVerified: true,
        createdAt: true,
        _count: {
          select: { words: true },
        },
      },
    });

    const userIds = users.map((u) => u.id);
    const reviewsCountMap = new Map<number, number>();
    if (userIds.length > 0 && typeof this.prisma.$queryRaw === 'function') {
      const reviewTotals = await this.prisma.$queryRaw<
        Array<{ owner: number; total_reviews: number }>
      >`
        SELECT
          w."owner" AS owner,
          COALESCE(SUM(r."correct_count" + r."wrong_count"), 0)::int AS total_reviews
        FROM "word" w
        INNER JOIN "review" r ON r."word" = w.id
        WHERE w."owner" = ANY(${userIds}::int[])
        GROUP BY w."owner"
      `;
      reviewTotals.forEach((row) => {
        reviewsCountMap.set(Number(row.owner), Number(row.total_reviews));
      });
    }

    return users.map((user) => ({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
      status: user.status,
      banReason: user.banReason,
      isEmailVerified: user.isEmailVerified,
      createdAt: new Date(Number(user.createdAt)).toISOString(),
      wordCount: user._count.words,
      reviewsCount: reviewsCountMap.get(user.id) ?? 0,
    }));
  }

  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        isEmailVerified: true,
        createdAt: true,
        updatedAt: true,
        avatar: true,
        status: true,
        banReason: true,
      },
    });

    if (!user) return null;

    return {
      ...user,
      createdAt: user.createdAt.toString(),
      updatedAt: user.updatedAt ? user.updatedAt.toString() : null,
    };
  }

  async getUserDetails(id: number) {
    const user = await this.findOne(id);
    if (!user) return null;

    const [words, totalWords, reviewAggregate, reviewedCount] =
      await Promise.all([
        this.prisma.word.findMany({
          where: { ownerId: id },
          take: 100,
          include: {
            reviews: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.word.count({ where: { ownerId: id } }),
        this.prisma.review.aggregate({
          where: { word: { ownerId: id } },
          _sum: { correctCount: true, wrongCount: true },
          _avg: { easeFactor: true },
        }),
        this.prisma.review.count({
          where: {
            word: { ownerId: id },
            OR: [{ correctCount: { gt: 0 } }, { wrongCount: { gt: 0 } }],
          },
        }),
      ]);

    const formattedWords = words.map((w) => ({
      ...w,
      createdAt: w.createdAt.toString(),
      updatedAt: w.updatedAt.toString(),
      reviews: w.reviews.map((r) => ({
        ...r,
        lastReviewed: r.lastReviewed ? r.lastReviewed.toString() : null,
        nextReview: r.nextReview.toString(),
        createdAt: r.createdAt.toString(),
        updatedAt: r.updatedAt.toString(),
      })),
    }));

    const totalCorrect = reviewAggregate._sum.correctCount || 0;
    const totalWrong = reviewAggregate._sum.wrongCount || 0;
    const totalAnswers = totalCorrect + totalWrong;
    const retentionRate =
      totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : 0;
    const avgEaseFactor =
      reviewedCount > 0 && reviewAggregate._avg.easeFactor
        ? parseFloat(reviewAggregate._avg.easeFactor.toFixed(2))
        : 2.5;

    return {
      user,
      stats: {
        totalWords,
        totalReviewed: reviewedCount,
        totalCorrect,
        totalWrong,
        retentionRate,
        avgEaseFactor,
      },
      words: formattedWords,
    };
  }

  async resetUserSrs(
    userId: number,
    actorId?: number,
    actorEmail?: string,
    ipAddress?: string,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw new NotFoundException(`User with ID ${userId} not found`);

    const resetAt = BigInt(Date.now());

    const wordsCount = await this.prisma.$transaction(async (tx) => {
      const [words, existingReviews] = await Promise.all([
        tx.word.findMany({
          where: { ownerId: userId },
          select: { id: true },
        }),
        tx.review.findMany({
          where: { word: { ownerId: userId } },
          select: { wordId: true },
        }),
      ]);

      if (words.length === 0) {
        return 0;
      }

      const existingWordIds = new Set(
        existingReviews.map(({ wordId }) => wordId),
      );
      const missingWordIds = words
        .map(({ id }) => id)
        .filter((wordId) => !existingWordIds.has(wordId));

      await tx.review.updateMany({
        where: { word: { ownerId: userId } },
        data: {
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

      if (missingWordIds.length > 0) {
        await tx.review.createMany({
          data: missingWordIds.map((wordId) => ({
            wordId,
            interval: 0,
            easeFactor: 2.5,
            repetitions: 0,
            correctCount: 0,
            wrongCount: 0,
            lastReviewed: null,
            nextReview: resetAt,
            updatedAt: resetAt,
          })),
          skipDuplicates: true,
        });
      }

      return words.length;
    });

    await this.auditService.logAction({
      actorId,
      actorEmail,
      ...(ipAddress && { ipAddress }),
      action: 'USER_RESET_SRS',
      targetType: 'User',
      targetId: String(userId),
      details: { userId, wordsCount },
    });

    return {
      success: true,
      message: `Reset SRS progress for ${wordsCount} words belonging to user #${userId}`,
      resetCount: wordsCount,
    };
  }

  async getUserSessions(userId: number) {
    const sessions = await this.prisma.refreshToken.findMany({
      where: { userId },
      select: {
        id: true,
        userId: true,
        userAgent: true,
        ipAddress: true,
        expiresAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return sessions.map((s) => ({
      ...s,
      createdAt: s.createdAt.toString(),
      expiresAt: s.expiresAt.toString(),
      isExpired: Number(s.expiresAt) < Date.now(),
    }));
  }

  async revokeSession(sessionId: number, actor?: ManagementActor) {
    const token = await this.prisma.refreshToken.findUnique({
      where: { id: sessionId },
    });
    if (!token) {
      throw new NotFoundException(`Session with ID ${sessionId} not found`);
    }

    const result = await this.prisma.refreshToken.delete({
      where: { id: sessionId },
    });
    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'SESSION_REVOKE',
      targetType: 'USER_SESSION',
      targetId: String(token.userId),
      details: {
        sessionId,
        ipAddress: token.ipAddress,
        userAgent: token.userAgent,
      },
    });
    return result;
  }

  async revokeAllUserSessions(userId: number, actor?: ManagementActor) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    const result = await this.prisma.refreshToken.deleteMany({
      where: { userId },
    });
    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'USER_REVOKE_ALL_SESSIONS',
      targetType: 'USER',
      targetId: String(userId),
      details: { revokedCount: result.count },
    });
    if (user) {
      await this.mailService.sendSessionsRevokedNotification(
        user.email,
        user.fullName,
      );
    }
    return result;
  }

  async update(
    id: number,
    data: Prisma.UserUpdateInput,
    actor?: ManagementActor,
  ) {
    if (data.role !== undefined || data.isActive !== undefined) {
      this.assertNotSelf(id, actor);
    }

    const normalizedData: Prisma.UserUpdateInput = { ...data };
    if (typeof normalizedData.email === 'string') {
      normalizedData.email = normalizedData.email.toLowerCase().trim();
    }
    if (typeof normalizedData.fullName === 'string') {
      normalizedData.fullName = normalizedData.fullName.trim();
    }
    if (typeof normalizedData.avatar === 'string') {
      normalizedData.avatar = normalizedData.avatar.trim() || null;
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: normalizedData,
        select: SAFE_USER_SELECT,
      });
      if (normalizedData.isActive === false) {
        await tx.refreshToken.deleteMany({ where: { userId: id } });
      }
      return user;
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'USER_UPDATE',
      targetType: 'USER',
      targetId: String(id),
      details: normalizedData as Record<string, unknown>,
    });
    return updated;
  }

  async createUser(
    data: {
      fullName: string;
      email: string;
      password?: string;
      role?: Role;
    },
    actor?: ManagementActor,
  ) {
    const rawPassword =
      data.password || crypto.randomBytes(18).toString('base64url');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(rawPassword, salt);

    const user = await this.prisma.user.create({
      data: {
        fullName: data.fullName.trim(),
        email: data.email.toLowerCase().trim(),
        password: hashedPassword,
        role: data.role || 'MEMBER',
        isActive: true,
        isEmailVerified: true,
      },
      select: SAFE_USER_SELECT,
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'USER_CREATE',
      targetType: 'USER',
      targetId: String(user.id),
      details: { email: user.email, fullName: user.fullName, role: user.role },
    });

    // Send Welcome Email with default credentials to new user
    await this.mailService.sendWelcomeNewUserEmail(
      user.email,
      user.fullName,
      rawPassword,
    );

    return user;
  }

  async resetPassword(id: number, actor?: ManagementActor) {
    this.assertNotSelf(id, actor);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    const temporaryPassword = crypto.randomBytes(18).toString('base64url');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(temporaryPassword, salt);

    const revoked = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: { password: hashedPassword },
      });

      return tx.refreshToken.deleteMany({
        where: { userId: id },
      });
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'USER_RESET_PASSWORD',
      targetType: 'USER',
      targetId: String(id),
      details: {
        email: user.email,
        temporaryPasswordSent: true,
        revokedSessionsCount: revoked.count,
      },
    });

    await this.mailService.sendAdminPasswordResetNotification(
      user.email,
      user.fullName,
      temporaryPassword,
    );

    return {
      message:
        'Temporary password generated and sent to the user. Active sessions revoked.',
      revokedSessionsCount: revoked.count,
    };
  }

  async banUser(id: number, reason: string, actor?: ManagementActor) {
    this.assertNotSelf(id, actor);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    const banReason = reason.trim();
    if (!banReason) {
      throw new BadRequestException('Ban reason is required');
    }
    const [updated, revoked] = await this.prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id },
        data: {
          isActive: false,
          status: 'banned',
          banReason,
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          avatar: true,
          role: true,
          isActive: true,
          status: true,
          banReason: true,
          isEmailVerified: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      const revokedTokens = await tx.refreshToken.deleteMany({
        where: { userId: id },
      });

      return [updatedUser, revokedTokens] as const;
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'USER_BAN',
      targetType: 'USER',
      targetId: String(id),
      details: {
        reason: banReason,
        email: user.email,
        revokedSessionsCount: revoked.count,
      },
    });

    await this.mailService.sendAccountStatusChangedNotification(
      user.email,
      user.fullName,
      false,
    );

    return {
      ...updated,
      createdAt: updated.createdAt.toString(),
      updatedAt: updated.updatedAt.toString(),
      revokedSessionsCount: revoked.count,
    };
  }

  async unbanUser(id: number, actor?: ManagementActor) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        isActive: true,
        status: 'active',
        banReason: null,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        avatar: true,
        role: true,
        isActive: true,
        status: true,
        banReason: true,
        isEmailVerified: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'USER_UNBAN',
      targetType: 'USER',
      targetId: String(id),
      details: { email: user.email },
    });

    await this.mailService.sendAccountStatusChangedNotification(
      user.email,
      user.fullName,
      true,
    );

    return {
      ...updated,
      createdAt: updated.createdAt.toString(),
      updatedAt: updated.updatedAt.toString(),
      revokedSessionsCount: 0,
    };
  }

  async toggleStatus(id: number, actor?: ManagementActor) {
    this.assertNotSelf(id, actor);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    if (user.status === 'banned') {
      throw new BadRequestException(
        'Cannot toggle status of a banned user. Please unban the user first.',
      );
    }

    const nextActive = !user.isActive;
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.user.update({
        where: { id },
        data: { isActive: nextActive },
        select: SAFE_USER_SELECT,
      });
      if (!nextActive) {
        await tx.refreshToken.deleteMany({ where: { userId: id } });
      }
      return result;
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'USER_TOGGLE_STATUS',
      targetType: 'USER',
      targetId: String(id),
      details: {
        previousStatus: user.isActive,
        newStatus: updated.isActive,
        email: user.email,
      },
    });

    await this.mailService.sendAccountStatusChangedNotification(
      updated.email,
      updated.fullName,
      updated.isActive,
    );

    return updated;
  }

  async toggleEmailVerified(id: number, actor?: ManagementActor) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { isEmailVerified: !user.isEmailVerified },
      select: SAFE_USER_SELECT,
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'USER_TOGGLE_VERIFY',
      targetType: 'USER',
      targetId: String(id),
      details: {
        previousState: user.isEmailVerified,
        newState: updated.isEmailVerified,
        email: user.email,
      },
    });

    return updated;
  }

  async deleteUser(id: number, actor?: ManagementActor) {
    this.assertNotSelf(id, actor);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const deleted = await this.prisma.$transaction(async (tx) => {
      await tx.archive.create({
        data: {
          fromModel: 'User',
          originalRecord: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            avatar: user.avatar,
            role: user.role,
            isActive: user.isActive,
            isEmailVerified: user.isEmailVerified,
            status: user.status,
            banReason: user.banReason,
            createdAt: user.createdAt.toString(),
            updatedAt: user.updatedAt.toString(),
          } as Prisma.InputJsonValue,
          originalRecordId: { id },
          createdAt: BigInt(Date.now()),
        },
      });

      await tx.review.deleteMany({ where: { word: { ownerId: id } } });
      await tx.wordRelation.deleteMany({ where: { word: { ownerId: id } } });
      await tx.word.deleteMany({ where: { ownerId: id } });
      await tx.refreshToken.deleteMany({ where: { userId: id } });
      await tx.gameSession.deleteMany({ where: { userId: id } });
      await tx.achievementUnlock.deleteMany({ where: { userId: id } });

      return tx.user.delete({
        where: { id },
        select: SAFE_USER_SELECT,
      });
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'USER_DELETE',
      targetType: 'USER',
      targetId: String(id),
      details: { email: user.email },
    });

    await this.mailService.sendAccountDeletedNotification(
      user.email,
      user.fullName,
    );

    return deleted;
  }

  async updateUserRole(id: number, role: Role, actor?: ManagementActor) {
    this.assertNotSelf(id, actor);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) return null;

    const updated = await this.prisma.user.update({
      where: { id },
      data: { role },
      select: SAFE_USER_SELECT,
    });

    await this.auditService.logAction({
      ...this.buildActorFields(actor),
      action: 'USER_UPDATE_ROLE',
      targetType: 'USER',
      targetId: String(id),
      details: {
        previousRole: user.role,
        newRole: updated.role,
        email: user.email,
      },
    });

    await this.mailService.sendUserRoleUpdatedNotification(
      updated.email,
      updated.fullName,
      updated.role,
    );

    return updated;
  }

  getMailPreview(type: string, fullName?: string, sampleCodeOrPass?: string) {
    return this.mailService.getTemplatePreview(
      type,
      fullName,
      sampleCodeOrPass,
    );
  }
}
