import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { VALID_WORD_TYPES } from '../word/word.constants';
import type {
  CustomWordTypeItem,
  UpdateSettingsDto,
} from './dto/update-settings.dto';

interface StoredSettings {
  darkTheme?: boolean;
  soundEnabled?: boolean;
  flashcardFront?: string;
  hasSeenGuide?: boolean;
  language?: string;
  wordTypes?: CustomWordTypeItem[] | { custom?: CustomWordTypeItem[] };
  audio?: {
    autoSpeak?: boolean;
    voiceLang?: string;
    rate?: number;
    pitch?: number;
  };
  learning?: {
    monthlyGoalDays?: number;
  };
  notifications?: {
    pushEnabled?: boolean;
    studyReminderEnabled?: boolean;
    streakWarningEnabled?: boolean;
    achievementEnabled?: boolean;
    reminderHour?: number;
    timezone?: string;
  };
  profile?: Record<string, unknown>;
  [key: string]: unknown;
}

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}

  private toStoredSettings(raw: unknown): StoredSettings {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return raw as StoredSettings;
    }
    return {};
  }

  private formatSettings(rawSettings: unknown) {
    const currentSettings = this.toStoredSettings(rawSettings);

    const storedWordTypes = currentSettings.wordTypes;
    const customWordTypes = Array.isArray(storedWordTypes)
      ? storedWordTypes
      : storedWordTypes &&
          typeof storedWordTypes === 'object' &&
          Array.isArray(storedWordTypes.custom)
        ? storedWordTypes.custom
        : [];

    return {
      preferences: {
        darkTheme: currentSettings.darkTheme ?? false,
        soundEnabled: currentSettings.soundEnabled ?? true,
        flashcardFront: currentSettings.flashcardFront ?? 'en',
        hasSeenGuide: currentSettings.hasSeenGuide ?? false,
      },
      wordTypes: {
        system: VALID_WORD_TYPES,
        custom: customWordTypes,
      },
      audio: {
        autoSpeak: currentSettings.audio?.autoSpeak ?? true,
        voiceLang: currentSettings.audio?.voiceLang ?? 'en-US',
        rate: currentSettings.audio?.rate ?? 1,
        pitch: currentSettings.audio?.pitch ?? 1,
      },
      learning: {
        monthlyGoalDays: currentSettings.learning?.monthlyGoalDays ?? 20,
      },
      notifications: {
        pushEnabled: currentSettings.notifications?.pushEnabled ?? false,
        studyReminderEnabled:
          currentSettings.notifications?.studyReminderEnabled ?? true,
        streakWarningEnabled:
          currentSettings.notifications?.streakWarningEnabled ?? true,
        achievementEnabled:
          currentSettings.notifications?.achievementEnabled ?? true,
        reminderHour: currentSettings.notifications?.reminderHour ?? 20,
        timezone:
          typeof currentSettings.notifications?.timezone === 'string' &&
          currentSettings.notifications.timezone.trim()
            ? currentSettings.notifications.timezone.trim()
            : 'Asia/Ho_Chi_Minh',
      },
      profile:
        currentSettings.profile && typeof currentSettings.profile === 'object'
          ? currentSettings.profile
          : {},
      language:
        typeof currentSettings.language === 'string'
          ? currentSettings.language
          : undefined,
    };
  }

  async getSettings(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { settings: true },
    });

    if (!user) throw new NotFoundException('User not found');

    return this.formatSettings(user.settings);
  }

  async updateSettings(userId: number, settings: UpdateSettingsDto) {
    const newSettings = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { settings: true },
      });

      if (!user) throw new NotFoundException('User not found');

      const currentSettings = this.toStoredSettings(user.settings);
      const normalizedSettings: Record<string, unknown> = { ...settings };
      if (settings.wordTypes && !Array.isArray(settings.wordTypes)) {
        normalizedSettings.wordTypes = Array.isArray(settings.wordTypes.custom)
          ? settings.wordTypes.custom
          : [];
      }
      const mergedSettings: StoredSettings = {
        ...currentSettings,
        ...normalizedSettings,
        ...(settings.audio
          ? {
              audio: {
                ...(currentSettings.audio || {}),
                ...settings.audio,
              },
            }
          : {}),
        ...(settings.learning
          ? {
              learning: {
                ...(currentSettings.learning || {}),
                ...settings.learning,
              },
            }
          : {}),
        ...(settings.notifications
          ? {
              notifications: {
                ...(currentSettings.notifications || {}),
                ...settings.notifications,
              },
            }
          : {}),
      };

      await tx.user.update({
        where: { id: userId },
        data: { settings: mergedSettings as Prisma.InputJsonValue },
      });

      return mergedSettings;
    });

    return {
      settings: this.formatSettings(newSettings),
      message: 'Settings updated successfully! ✨',
    };
  }

  async getValidTypes(userId: number): Promise<string[]> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { settings: true },
    });
    const settings = this.toStoredSettings(user?.settings);
    const storedWordTypes = settings.wordTypes;
    const rawCustomTypes: CustomWordTypeItem[] = Array.isArray(storedWordTypes)
      ? storedWordTypes
      : storedWordTypes &&
          typeof storedWordTypes === 'object' &&
          Array.isArray(storedWordTypes.custom)
        ? storedWordTypes.custom
        : [];
    const customTypes = rawCustomTypes
      .filter(
        (type) =>
          type &&
          typeof type.value === 'string' &&
          type.value.trim().length > 0,
      )
      .map((type) => type.value.trim());
    return [...VALID_WORD_TYPES, ...customTypes];
  }

  async deactivateAccount(userId: number) {
    // 1. Delete all user data
    await this.prisma.$transaction([
      this.prisma.refreshToken.deleteMany({ where: { userId } }),
      this.prisma.gameSession.deleteMany({ where: { userId } }),
      this.prisma.achievementUnlock.deleteMany({ where: { userId } }),
      // Delete child records first to avoid foreign key constraint errors
      this.prisma.review.deleteMany({ where: { word: { ownerId: userId } } }),
      this.prisma.wordRelation.deleteMany({
        where: { word: { ownerId: userId } },
      }),
      // Now delete words
      this.prisma.word.deleteMany({ where: { ownerId: userId } }),
      // Update user status and immediately invalidate active JWTs
      this.prisma.user.update({
        where: { id: userId },
        data: {
          isActive: false,
          status: 'deleted',
          settings: {},
          fullName: 'Deleted User',
          email: `deleted_${userId}_${Date.now()}@lexinote.internal`, // Free up original email
          password: 'DEACTIVATED_ACCOUNT', // Scramble password
        },
      }),
    ]);

    return { message: 'Account deactivated and data wiped successfully! 👋' };
  }
}
