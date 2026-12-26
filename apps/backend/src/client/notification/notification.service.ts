import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';

export interface WebPushClientLike {
  setVapidDetails: (
    subject: string,
    publicKey: string,
    privateKey: string,
  ) => void;
  sendNotification: (
    subscription: {
      endpoint: string;
      keys: { p256dh: string; auth: string };
    },
    payload?: string,
    options?: { TTL?: number },
  ) => Promise<unknown>;
}
import type {
  DispatchRemindersDto,
  GetNotificationsQueryDto,
  SubscribePushDto,
} from './dto/notification.dto';

export interface NotificationSettingsNormalized {
  pushEnabled: boolean;
  studyReminderEnabled: boolean;
  streakWarningEnabled: boolean;
  achievementEnabled: boolean;
  reminderHour: number;
  timezone: string;
  language: 'en' | 'vi';
}

export interface PushDeliverySummary {
  configured: boolean;
  attempted: number;
  delivered: number;
  removedStale: number;
}

const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh';
const DEFAULT_REMINDER_HOUR = 20;
const DEDUPE_WINDOW_MS = 20 * 60 * 60 * 1000;

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);
  private webPushClientPromise: Promise<WebPushClientLike> | null = null;
  private vapidAppliedForKey: string | null = null;

  constructor(private readonly prisma: PrismaService) {}

  protected loadWebPushModule(): Promise<WebPushClientLike> {
    if (!this.webPushClientPromise) {
      // Preserve native ESM import() in NestJS CommonJS builds for ESM-only web-push v4
      // eslint-disable-next-line @typescript-eslint/no-implied-eval
      const loadEsm = new Function(
        'return import("web-push");',
      ) as () => Promise<WebPushClientLike>;
      this.webPushClientPromise = loadEsm();
    }
    return this.webPushClientPromise;
  }

  getPushConfig(): { configured: boolean; publicKey: string | null } {
    const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
    const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
    if (!publicKey || !privateKey) {
      return { configured: false, publicKey: null };
    }
    return { configured: true, publicKey };
  }

  private async getConfiguredWebPushClient(): Promise<WebPushClientLike | null> {
    const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
    const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
    const subject = (
      process.env.VAPID_SUBJECT || 'mailto:support@lexinote.app'
    ).trim();

    if (!publicKey || !privateKey) {
      return null;
    }

    try {
      const client = await this.loadWebPushModule();
      const cacheKey = `${subject}|${publicKey}|${privateKey.length}`;
      if (this.vapidAppliedForKey !== cacheKey) {
        client.setVapidDetails(subject, publicKey, privateKey);
        this.vapidAppliedForKey = cacheKey;
      }
      return client;
    } catch (error) {
      this.logger.warn(
        `Invalid VAPID configuration; web push disabled (${error instanceof Error ? error.message : 'unknown error'})`,
      );
      return null;
    }
  }

  assertValidCronSecret(providedSecret?: string): void {
    const expected = (process.env.CRON_SECRET || '').trim();
    if (!expected) {
      throw new ServiceUnavailableException(
        'CRON_SECRET is not configured on the server.',
      );
    }

    const candidate = (providedSecret || '').trim();
    const expectedBuf = Buffer.from(expected, 'utf8');
    const candidateBuf = Buffer.from(candidate, 'utf8');
    if (
      expectedBuf.length !== candidateBuf.length ||
      !timingSafeEqual(expectedBuf, candidateBuf)
    ) {
      throw new UnauthorizedException('Invalid cron secret.');
    }
  }

  parseUserNotificationSettings(raw: unknown): NotificationSettingsNormalized {
    const root =
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    const notif =
      root.notifications &&
      typeof root.notifications === 'object' &&
      !Array.isArray(root.notifications)
        ? (root.notifications as Record<string, unknown>)
        : {};

    const rawHour =
      typeof notif.reminderHour === 'number' &&
      Number.isInteger(notif.reminderHour) &&
      notif.reminderHour >= 0 &&
      notif.reminderHour <= 23
        ? notif.reminderHour
        : DEFAULT_REMINDER_HOUR;

    const rawTz =
      typeof notif.timezone === 'string' && notif.timezone.trim()
        ? notif.timezone.trim()
        : DEFAULT_TIMEZONE;

    const langRaw = typeof root.language === 'string' ? root.language : 'en';
    const language: 'en' | 'vi' = langRaw.toLowerCase().startsWith('vi')
      ? 'vi'
      : 'en';

    return {
      pushEnabled: Boolean(notif.pushEnabled),
      studyReminderEnabled: notif.studyReminderEnabled !== false,
      streakWarningEnabled: notif.streakWarningEnabled !== false,
      achievementEnabled: notif.achievementEnabled !== false,
      reminderHour: rawHour,
      timezone: this.sanitizeTimezone(rawTz),
      language,
    };
  }

  private sanitizeTimezone(tz: string): string {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
      return tz;
    } catch {
      return DEFAULT_TIMEZONE;
    }
  }

  getLocalTimeParts(
    date: Date,
    timezone: string,
  ): { hour: number; dateKey: string } {
    const safeTz = this.sanitizeTimezone(timezone);
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    });
    const parts = formatter.formatToParts(date);
    const get = (type: string) =>
      parts.find((part) => part.type === type)?.value || '00';
    const hour = Number.parseInt(get('hour'), 10);
    return {
      hour: Number.isFinite(hour) ? hour % 24 : 0,
      dateKey: `${get('year')}-${get('month')}-${get('day')}`,
    };
  }

  private formatNotificationRecord(record: {
    id: number;
    type: NotificationType;
    title: string;
    body: string;
    actionUrl: string | null;
    metadata: Prisma.JsonValue;
    isRead: boolean;
    readAt: bigint | null;
    createdAt: bigint;
  }) {
    return {
      id: record.id,
      type: record.type,
      title: record.title,
      body: record.body,
      actionUrl: record.actionUrl,
      metadata: record.metadata,
      isRead: record.isRead,
      readAt: record.readAt !== null ? Number(record.readAt) : null,
      createdAt: Number(record.createdAt),
    };
  }

  async listNotifications(userId: number, query: GetNotificationsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(query.unreadOnly ? { isRead: false } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return {
      data: items.map((item) => this.formatNotificationRecord(item)),
      unreadCount,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getUnreadCount(userId: number) {
    const unreadCount = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });
    return { unreadCount };
  }

  async markRead(userId: number, notificationId: number) {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }

    if (existing.isRead) {
      return this.formatNotificationRecord(existing);
    }

    const updated = await this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true, readAt: BigInt(Date.now()) },
    });
    return this.formatNotificationRecord(updated);
  }

  async markAllRead(userId: number) {
    const res = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: BigInt(Date.now()) },
    });
    return { updated: res.count };
  }

  async deleteNotification(userId: number, notificationId: number) {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }
    await this.prisma.notification.delete({ where: { id: notificationId } });
    return { deleted: true };
  }

  async clearReadNotifications(userId: number) {
    const res = await this.prisma.notification.deleteMany({
      where: { userId, isRead: true },
    });
    return { deleted: res.count };
  }

  private extractEndpointHost(endpoint: string): string {
    try {
      return new URL(endpoint).host;
    } catch {
      return 'push-service';
    }
  }

  async listSubscriptions(userId: number) {
    const subs = await this.prisma.pushSubscription.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return subs.map((sub) => ({
      id: sub.id,
      endpoint: sub.endpoint,
      endpointHost: this.extractEndpointHost(sub.endpoint),
      deviceLabel: sub.deviceLabel || this.extractEndpointHost(sub.endpoint),
      lastUsedAt: sub.lastUsedAt !== null ? Number(sub.lastUsedAt) : null,
      createdAt: Number(sub.createdAt),
    }));
  }

  async subscribePush(userId: number, dto: SubscribePushDto) {
    const now = BigInt(Date.now());
    const saved = await this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint },
      create: {
        userId,
        endpoint: dto.endpoint,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        deviceLabel: dto.deviceLabel?.trim() || null,
        userAgent: dto.userAgent?.trim() || null,
        lastUsedAt: now,
      },
      update: {
        userId,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        deviceLabel: dto.deviceLabel?.trim() || null,
        userAgent: dto.userAgent?.trim() || null,
        lastUsedAt: now,
      },
    });

    return {
      id: saved.id,
      endpoint: saved.endpoint,
      endpointHost: this.extractEndpointHost(saved.endpoint),
      deviceLabel:
        saved.deviceLabel || this.extractEndpointHost(saved.endpoint),
      lastUsedAt: saved.lastUsedAt !== null ? Number(saved.lastUsedAt) : null,
      createdAt: Number(saved.createdAt),
    };
  }

  async unsubscribePushByEndpoint(userId: number, endpoint: string) {
    const res = await this.prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });
    return { removed: res.count };
  }

  async deleteSubscription(userId: number, subscriptionId: number) {
    const existing = await this.prisma.pushSubscription.findFirst({
      where: { id: subscriptionId, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Push subscription not found');
    }
    await this.prisma.pushSubscription.delete({
      where: { id: subscriptionId },
    });
    return { deleted: true };
  }

  async deliverWebPushToUser(
    userId: number,
    payload: {
      title: string;
      body: string;
      url?: string;
      tag?: string;
      notificationId?: number;
    },
  ): Promise<PushDeliverySummary> {
    const { configured } = this.getPushConfig();
    const subs = await this.prisma.pushSubscription.findMany({
      where: { userId },
    });

    if (!configured || subs.length === 0) {
      return {
        configured,
        attempted: 0,
        delivered: 0,
        removedStale: 0,
      };
    }

    const webpush = await this.getConfiguredWebPushClient();
    if (!webpush) {
      return {
        configured: false,
        attempted: 0,
        delivered: 0,
        removedStale: 0,
      };
    }

    const serialized = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || '/study',
      tag: payload.tag || 'lexinote-notification',
      icon: '/icons/pwa-192x192.png',
      badge: '/icons/pwa-192x192.png',
      notificationId: payload.notificationId,
    });

    let delivered = 0;
    const staleIds: number[] = [];
    const activeIds: number[] = [];

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            serialized,
            { TTL: 60 * 60 * 12 },
          );
          delivered += 1;
          activeIds.push(sub.id);
        } catch (error: unknown) {
          const statusCode =
            error &&
            typeof error === 'object' &&
            'statusCode' in error &&
            typeof (error as { statusCode?: unknown }).statusCode === 'number'
              ? (error as { statusCode: number }).statusCode
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          } else {
            this.logger.warn(
              `Web push delivery failed for subscription #${sub.id} (status ${statusCode || 'unknown'})`,
            );
          }
        }
      }),
    );

    if (staleIds.length > 0) {
      await this.prisma.pushSubscription.deleteMany({
        where: { id: { in: staleIds } },
      });
    }
    if (activeIds.length > 0) {
      await this.prisma.pushSubscription.updateMany({
        where: { id: { in: activeIds } },
        data: { lastUsedAt: BigInt(Date.now()) },
      });
    }

    return {
      configured: true,
      attempted: subs.length,
      delivered,
      removedStale: staleIds.length,
    };
  }

  async createAndDeliverNotification(params: {
    userId: number;
    type: NotificationType;
    title: string;
    body: string;
    actionUrl?: string;
    metadata?: Record<string, unknown>;
    sendPush?: boolean;
  }) {
    const created = await this.prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        body: params.body,
        actionUrl: params.actionUrl || '/study',
        metadata: (params.metadata || undefined) as
          Prisma.InputJsonValue | undefined,
      },
    });

    let push: PushDeliverySummary = {
      configured: this.getPushConfig().configured,
      attempted: 0,
      delivered: 0,
      removedStale: 0,
    };

    if (params.sendPush !== false) {
      push = await this.deliverWebPushToUser(params.userId, {
        title: params.title,
        body: params.body,
        url: params.actionUrl || '/study',
        tag: `lexinote-${params.type.toLowerCase()}`,
        notificationId: created.id,
      });
    }

    return {
      notification: this.formatNotificationRecord(created),
      push,
    };
  }

  async sendTestNotification(userId: number, acceptLang?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { settings: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const prefs = this.parseUserNotificationSettings(user.settings);
    const isVi = (acceptLang || prefs.language).toLowerCase().startsWith('vi');

    return this.createAndDeliverNotification({
      userId,
      type: NotificationType.SYSTEM,
      title: isVi
        ? '🔔 Thông báo thử nghiệm từ LexiNote'
        : '🔔 LexiNote Test Notification',
      body: isVi
        ? 'Nhắc nhở học tập đã sẵn sàng! Bạn sẽ nhận thông báo khi có từ đến hạn ôn tập.'
        : 'Study reminders are ready! You will be notified when flashcards are due for review.',
      actionUrl: '/study',
      metadata: { test: true },
      sendPush: true,
    });
  }

  async dispatchScheduledReminders(options: DispatchRemindersDto = {}) {
    const now = new Date();
    const nowMs = BigInt(now.getTime());
    const dedupeSince = BigInt(now.getTime() - DEDUPE_WINDOW_MS);

    const users = await this.prisma.user.findMany({
      where: { isActive: true, status: 'active' },
      select: { id: true, settings: true },
    });

    let matchedUsers = 0;
    let remindersSent = 0;
    let streakWarningsSent = 0;
    let pushDelivered = 0;
    let pushRemoved = 0;

    for (const user of users) {
      const prefs = this.parseUserNotificationSettings(user.settings);
      if (!prefs.studyReminderEnabled && !prefs.streakWarningEnabled) {
        continue;
      }

      const { hour, dateKey } = this.getLocalTimeParts(now, prefs.timezone);
      const effectiveHour =
        typeof options.forceHour === 'number' ? options.forceHour : hour;

      if (effectiveHour !== prefs.reminderHour) {
        continue;
      }

      matchedUsers += 1;

      const [dueReviews, newWordsWithoutReview, recentNotifs, latestLogs] =
        await Promise.all([
          this.prisma.review.count({
            where: {
              word: { ownerId: user.id },
              nextReview: { lte: nowMs },
            },
          }),
          this.prisma.word.count({
            where: {
              ownerId: user.id,
              reviews: { none: {} },
            },
          }),
          this.prisma.notification.findMany({
            where: {
              userId: user.id,
              createdAt: { gte: dedupeSince },
              type: {
                in: [
                  NotificationType.STUDY_REMINDER,
                  NotificationType.STREAK_WARNING,
                ],
              },
            },
            select: { type: true },
          }),
          this.prisma.reviewLog.findMany({
            where: { userId: user.id },
            orderBy: { reviewedAt: 'desc' },
            take: 1,
            select: { reviewedAt: true },
          }),
        ]);

      const dueCount = dueReviews + newWordsWithoutReview;
      const alreadySentTypes = new Set(recentNotifs.map((n) => n.type));

      const lastReviewedDateKey = latestLogs[0]
        ? this.getLocalTimeParts(
            new Date(Number(latestLogs[0].reviewedAt)),
            prefs.timezone,
          ).dateKey
        : null;
      const studiedToday = lastReviewedDateKey === dateKey;

      if (
        prefs.studyReminderEnabled &&
        dueCount > 0 &&
        !alreadySentTypes.has(NotificationType.STUDY_REMINDER)
      ) {
        if (!options.dryRun) {
          const isVi = prefs.language === 'vi';
          const result = await this.createAndDeliverNotification({
            userId: user.id,
            type: NotificationType.STUDY_REMINDER,
            title: isVi
              ? `📚 Bạn có ${dueCount} từ cần ôn hôm nay`
              : `📚 You have ${dueCount} ${dueCount === 1 ? 'word' : 'words'} due for review`,
            body: isVi
              ? 'Dành 3 phút ôn nhanh flashcard để ghi nhớ lâu hơn nhé!'
              : 'Take 3 minutes to review your SRS flashcards and lock them into memory.',
            actionUrl: '/study',
            metadata: { dueCount, dateKey },
            sendPush: prefs.pushEnabled,
          });
          pushDelivered += result.push.delivered;
          pushRemoved += result.push.removedStale;
        }
        remindersSent += 1;
      } else if (
        prefs.streakWarningEnabled &&
        !studiedToday &&
        latestLogs.length > 0 &&
        !alreadySentTypes.has(NotificationType.STREAK_WARNING)
      ) {
        if (!options.dryRun) {
          const isVi = prefs.language === 'vi';
          const result = await this.createAndDeliverNotification({
            userId: user.id,
            type: NotificationType.STREAK_WARNING,
            title: isVi
              ? '🔥 Đừng để mất chuỗi ngày học hôm nay!'
              : '🔥 Keep your study streak alive today!',
            body: isVi
              ? 'Hôm nay bạn chưa ôn tập — hoàn thành 1 lượt học ngắn để giữ streak nhé.'
              : 'You have not reviewed yet today — finish a quick session to protect your streak.',
            actionUrl: '/study',
            metadata: { dateKey },
            sendPush: prefs.pushEnabled,
          });
          pushDelivered += result.push.delivered;
          pushRemoved += result.push.removedStale;
        }
        streakWarningsSent += 1;
      }
    }

    return {
      processedUsers: users.length,
      matchedUsers,
      remindersSent,
      streakWarningsSent,
      pushDelivered,
      pushRemoved,
      dryRun: Boolean(options.dryRun),
    };
  }
}
