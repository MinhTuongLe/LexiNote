import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, RouterModule } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './client/auth/auth.module';
import { UserModule } from './client/user/user.module';
import { WordModule } from './client/word/word.module';
import { ReviewModule } from './client/review/review.module';
import { MetaModule } from './meta/meta.module';
import { SettingsModule } from './client/settings/settings.module';
import { AnalyticsModule } from './dashboard/analytics/analytics.module';
import { ManagementModule } from './dashboard/management/management.module';
import { DashboardAuthModule } from './dashboard/auth/dashboard-auth.module';
import { DashboardWordsModule } from './dashboard/words/words.module';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { DashboardConfigModule } from './dashboard/config/dashboard-config.module';
import { DashboardConfigService } from './dashboard/config/config.service';
import { AuditModule } from './dashboard/audit/audit.module';
import { ModerationModule } from './dashboard/moderation/moderation.module';
import { AchievementModule } from './client/achievement/achievement.module';
import { GameModule } from './client/game/game.module';
import { DeckModule } from './client/deck/deck.module';
import { NotificationModule } from './client/notification/notification.module';
import { DeckAdminModule } from './dashboard/decks/deck-admin.module';
import { SystemMaintenanceGuard } from './common/guards/system-maintenance.guard';

import { MailModule } from './common/mail/mail.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    MailModule,
    // Client
    AuthModule,
    UserModule,
    WordModule,
    ReviewModule,
    SettingsModule,
    AchievementModule,
    GameModule,
    DeckModule,
    NotificationModule,
    // Dashboard
    AnalyticsModule,
    ManagementModule,
    DashboardAuthModule,
    DashboardWordsModule,
    DashboardConfigModule,
    AuditModule,
    ModerationModule,
    DeckAdminModule,
    MetaModule,
    ThrottlerModule.forRootAsync({
      imports: [DashboardConfigModule],
      inject: [DashboardConfigService],
      useFactory: (configService: DashboardConfigService) => ({
        throttlers: [
          {
            ttl: 60000,
            limit: async () => {
              const flags = await configService.getRuntimeFlags();
              return flags.rateLimit;
            },
          },
        ],
      }),
    }),
    RouterModule.register([
      {
        path: 'v1/client',
        children: [
          { path: '/', module: AuthModule },
          { path: '/', module: UserModule },
          { path: '/', module: WordModule },
          { path: '/', module: ReviewModule },
          { path: '/', module: SettingsModule },
          { path: '/', module: AchievementModule },
          { path: '/', module: GameModule },
          { path: '/', module: DeckModule },
          { path: '/', module: NotificationModule },
          { path: '/', module: MetaModule },
        ],
      },
      {
        path: 'v1/dashboard',
        children: [
          { path: '/', module: AnalyticsModule },
          { path: '/', module: ManagementModule },
          { path: '/', module: DashboardAuthModule },
          { path: '/', module: DashboardWordsModule },
          { path: '/', module: DashboardConfigModule },
          { path: '/', module: AuditModule },
          { path: '/', module: ModerationModule },
          { path: '/', module: DeckAdminModule },
        ],
      },
    ]),
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: SystemMaintenanceGuard,
    },
  ],
})
export class AppModule {}
// Rebuild trigger
