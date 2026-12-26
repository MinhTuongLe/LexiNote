import {
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  NotificationService,
  type WebPushClientLike,
} from './notification.service';

class TestableNotificationService extends NotificationService {
  constructor(
    prisma: PrismaService,
    private readonly mockWebPush: WebPushClientLike,
  ) {
    super(prisma);
  }

  protected override loadWebPushModule(): Promise<WebPushClientLike> {
    return Promise.resolve(this.mockWebPush);
  }
}

describe('NotificationService', () => {
  const originalEnv = process.env;

  const createWebPushMock = (): WebPushClientLike => ({
    setVapidDetails: jest.fn(),
    sendNotification: jest.fn(),
  });

  const createPrismaMock = () => ({
    notification: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    pushSubscription: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      upsert: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    review: {
      count: jest.fn(),
    },
    word: {
      count: jest.fn(),
    },
    reviewLog: {
      findMany: jest.fn(),
    },
  });

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    delete process.env.CRON_SECRET;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('validates X-Cron-Secret safely and rejects missing or mismatched secrets', () => {
    const prisma = createPrismaMock();
    const service = new TestableNotificationService(
      prisma as unknown as PrismaService,
      createWebPushMock(),
    );

    expect(() => service.assertValidCronSecret('abc')).toThrow(
      ServiceUnavailableException,
    );

    process.env.CRON_SECRET = 'super-secret-cron-token';
    expect(() => service.assertValidCronSecret('wrong-token')).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      service.assertValidCronSecret('super-secret-cron-token'),
    ).not.toThrow();
  });

  it('returns unconfigured push config when VAPID env vars are missing, and configured when present', () => {
    const prisma = createPrismaMock();
    const service = new TestableNotificationService(
      prisma as unknown as PrismaService,
      createWebPushMock(),
    );
    expect(service.getPushConfig()).toEqual({
      configured: false,
      publicKey: null,
    });

    process.env.VAPID_PUBLIC_KEY = 'BTestPublicKey123';
    process.env.VAPID_PRIVATE_KEY = 'TestPrivateKey123';
    expect(service.getPushConfig()).toEqual({
      configured: true,
      publicKey: 'BTestPublicKey123',
    });
  });

  it('lists notifications with unreadCount and throws NotFoundException on invalid markRead id', async () => {
    const prisma = createPrismaMock();
    const service = new TestableNotificationService(
      prisma as unknown as PrismaService,
      createWebPushMock(),
    );

    prisma.notification.findMany.mockResolvedValue([
      {
        id: 1,
        type: NotificationType.STUDY_REMINDER,
        title: 'Study time',
        body: '5 words due',
        actionUrl: '/study',
        metadata: { dueCount: 5 },
        isRead: false,
        readAt: null,
        createdAt: BigInt(1700000000000),
      },
    ]);
    prisma.notification.count.mockResolvedValueOnce(1).mockResolvedValueOnce(1);

    const res = await service.listNotifications(42, { page: 1, limit: 20 });
    expect(res.unreadCount).toBe(1);
    expect(res.data[0]).toMatchObject({
      id: 1,
      title: 'Study time',
      createdAt: 1700000000000,
    });

    prisma.notification.findFirst.mockResolvedValue(null);
    await expect(service.markRead(42, 999)).rejects.toThrow(NotFoundException);
  });

  it('delivers web push and automatically deletes stale 410 Gone subscriptions', async () => {
    process.env.VAPID_PUBLIC_KEY = 'BPublicKey';
    process.env.VAPID_PRIVATE_KEY = 'PrivateKey';
    const prisma = createPrismaMock();
    const webpushMock = createWebPushMock();
    const service = new TestableNotificationService(
      prisma as unknown as PrismaService,
      webpushMock,
    );

    prisma.pushSubscription.findMany.mockResolvedValue([
      { id: 1, endpoint: 'https://push.example/ok', p256dh: 'k1', auth: 'a1' },
      {
        id: 2,
        endpoint: 'https://push.example/gone',
        p256dh: 'k2',
        auth: 'a2',
      },
    ]);

    (webpushMock.sendNotification as jest.Mock)
      .mockResolvedValueOnce({ statusCode: 201 })
      .mockRejectedValueOnce({ statusCode: 410 });

    const summary = await service.deliverWebPushToUser(7, {
      title: 'Test',
      body: 'Hello',
      url: '/study',
    });

    expect(webpushMock.setVapidDetails).toHaveBeenCalledWith(
      'mailto:support@lexinote.app',
      'BPublicKey',
      'PrivateKey',
    );
    expect(summary).toEqual({
      configured: true,
      attempted: 2,
      delivered: 1,
      removedStale: 1,
    });
    expect(prisma.pushSubscription.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: [2] } },
    });
    expect(prisma.pushSubscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: [1] } } }),
    );
  });

  it('dispatches localized study reminders for users matching reminderHour and deduplicates within 20h', async () => {
    const prisma = createPrismaMock();
    const service = new TestableNotificationService(
      prisma as unknown as PrismaService,
      createWebPushMock(),
    );

    prisma.user.findMany.mockResolvedValue([
      {
        id: 10,
        settings: {
          language: 'vi',
          notifications: {
            pushEnabled: false,
            studyReminderEnabled: true,
            reminderHour: 20,
            timezone: 'Asia/Ho_Chi_Minh',
          },
        },
      },
      {
        id: 11,
        settings: {
          language: 'en',
          notifications: {
            pushEnabled: false,
            studyReminderEnabled: true,
            reminderHour: 20,
            timezone: 'Asia/Ho_Chi_Minh',
          },
        },
      },
    ]);

    prisma.review.count.mockResolvedValueOnce(3).mockResolvedValueOnce(3);
    prisma.word.count.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    prisma.notification.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ type: NotificationType.STUDY_REMINDER }]);
    prisma.reviewLog.findMany.mockResolvedValue([]);
    prisma.notification.create.mockResolvedValue({
      id: 100,
      type: NotificationType.STUDY_REMINDER,
      title: '📚 Bạn có 4 từ cần ôn hôm nay',
      body: 'Dành 3 phút ôn nhanh flashcard để ghi nhớ lâu hơn nhé!',
      actionUrl: '/study',
      metadata: { dueCount: 4 },
      isRead: false,
      readAt: null,
      createdAt: BigInt(Date.now()),
    });
    prisma.pushSubscription.findMany.mockResolvedValue([]);

    const summary = await service.dispatchScheduledReminders({ forceHour: 20 });

    expect(summary).toMatchObject({
      processedUsers: 2,
      matchedUsers: 2,
      remindersSent: 1,
      streakWarningsSent: 0,
    });
    expect(prisma.notification.create).toHaveBeenCalledTimes(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 10,
          type: NotificationType.STUDY_REMINDER,
          title: expect.stringContaining('4 từ cần ôn'),
        }),
      }),
    );
  });
});
