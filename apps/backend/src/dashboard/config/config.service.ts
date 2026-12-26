import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { UpdateConfigDto } from './dto/update-config.dto';
import { AuditService } from '../audit/audit.service';

export interface ConfigActor {
  id?: number;
  email?: string;
  ipAddress?: string;
}

@Injectable()
export class DashboardConfigService {
  private static readonly FLAGS_CACHE_TTL_MS = 10_000;
  private flagsCache: {
    isMaintenanceMode: boolean;
    isRegistrationOpen: boolean;
    rateLimit: number;
    corsEnabled: boolean;
    debugMode: boolean;
  } | null = null;
  private flagsCacheExpiresAt = 0;

  private applyDebugLogLevel(debugMode: boolean) {
    Logger.overrideLogger(
      debugMode
        ? ['error', 'warn', 'log', 'debug', 'verbose']
        : ['error', 'warn', 'log'],
    );
  }

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    @Optional() private auditService?: AuditService,
  ) {}

  private buildActorFields(actor?: ConfigActor) {
    if (!actor) return {};
    return {
      ...(actor.id !== undefined && { actorId: actor.id }),
      ...(actor.email && { actorEmail: actor.email }),
      ...(actor.ipAddress && { ipAddress: actor.ipAddress }),
    };
  }

  async getSystemConfig() {
    const database = await this.getDatabaseMetrics();
    const config = await this.getOrCreateConfig();

    return {
      isMaintenanceMode: config.isMaintenanceMode,
      isRegistrationOpen: config.isRegistrationOpen,
      config: {
        isMaintenanceMode: config.isMaintenanceMode,
        isRegistrationOpen: config.isRegistrationOpen,
        rateLimit: config.rateLimit,
        corsEnabled: config.corsEnabled,
        debugMode: config.debugMode,
      },
      infrastructure: {
        baseUrl:
          this.configService.get<string>('API_BASE_URL') ||
          'http://localhost:1337/api',
        environment:
          this.configService.get<string>('NODE_ENV') || 'development',
        gzip: true,
        version: process.env.npm_package_version || '1.0.0',
      },
      security: {
        rateLimit: config.rateLimit,
        cors:
          this.configService
            .get<string>('ALLOWED_ORIGINS')
            ?.split(',')
            .map((origin) => origin.trim())
            .filter(Boolean) || [],
        corsEnabled: config.corsEnabled,
        debugMode: config.debugMode,
        jwtExpires: this.configService.get<string>('JWT_EXPIRES_IN') || '1d',
      },
      database,
    };
  }

  async updateConfig(data: UpdateConfigDto, actor?: ConfigActor) {
    const current = await this.getOrCreateConfig();
    const next = await this.prisma.systemConfig.update({
      where: { id: current.id },
      data: {
        isMaintenanceMode:
          typeof data.isMaintenanceMode === 'boolean'
            ? data.isMaintenanceMode
            : current.isMaintenanceMode,
        isRegistrationOpen:
          typeof data.isRegistrationOpen === 'boolean'
            ? data.isRegistrationOpen
            : current.isRegistrationOpen,
        rateLimit:
          typeof data.rateLimit === 'number' && data.rateLimit > 0
            ? Math.floor(data.rateLimit)
            : current.rateLimit,
        corsEnabled:
          typeof data.corsEnabled === 'boolean'
            ? data.corsEnabled
            : current.corsEnabled,
        debugMode:
          typeof data.debugMode === 'boolean'
            ? data.debugMode
            : current.debugMode,
        updatedAt: BigInt(Date.now()),
      },
    });

    this.applyDebugLogLevel(next.debugMode);

    this.flagsCache = {
      isMaintenanceMode: next.isMaintenanceMode,
      isRegistrationOpen: next.isRegistrationOpen,
      rateLimit: next.rateLimit,
      corsEnabled: next.corsEnabled,
      debugMode: next.debugMode,
    };
    this.flagsCacheExpiresAt =
      Date.now() + DashboardConfigService.FLAGS_CACHE_TTL_MS;

    await this.auditService?.logAction({
      ...this.buildActorFields(actor),
      action: 'SYSTEM_CONFIG_UPDATE',
      targetType: 'SYSTEM_CONFIG',
      targetId: String(next.id),
      details: {
        previous: this.serializeConfig(current),
        next: this.serializeConfig(next),
      },
    });

    return {
      success: true,
      message: 'System configuration updated successfully.',
      config: this.serializeConfig(next),
    };
  }

  async getRuntimeFlags() {
    const now = Date.now();
    if (this.flagsCache && now < this.flagsCacheExpiresAt) {
      return this.flagsCache;
    }
    const config = await this.getOrCreateConfig();
    const debugMode = Boolean(config.debugMode);
    this.applyDebugLogLevel(debugMode);
    this.flagsCache = {
      isMaintenanceMode: config.isMaintenanceMode,
      isRegistrationOpen: config.isRegistrationOpen,
      rateLimit: config.rateLimit ?? 100,
      corsEnabled: config.corsEnabled ?? true,
      debugMode,
    };
    this.flagsCacheExpiresAt = now + DashboardConfigService.FLAGS_CACHE_TTL_MS;
    return this.flagsCache;
  }

  async getFlags() {
    const flags = await this.getRuntimeFlags();
    return {
      isMaintenanceMode: flags.isMaintenanceMode,
      isRegistrationOpen: flags.isRegistrationOpen,
    };
  }

  async purgeExpiredTokens(actor?: ConfigActor) {
    const result = await this.prisma.refreshToken.deleteMany({
      where: { expiresAt: { lt: BigInt(Date.now()) } },
    });

    await this.auditService?.logAction({
      ...this.buildActorFields(actor),
      action: 'CLEANER_PURGE_EXPIRED_TOKENS',
      targetType: 'REFRESH_TOKEN',
      details: { deletedCount: result.count },
    });

    return {
      success: true,
      deletedCount: result.count,
      message: `Purged ${result.count} expired refresh tokens from the database.`,
    };
  }

  async cleanOrphanedRecords(actor?: ConfigActor) {
    const [cleanedRelationsCount, cleanedReviewsCount] =
      await this.prisma.$transaction([
        this.prisma.$executeRaw`
          DELETE FROM "wordrelation" wr
          WHERE NOT EXISTS (
            SELECT 1 FROM "word" w WHERE w.id = wr.word
          )
        `,
        this.prisma.$executeRaw`
          DELETE FROM "review" r
          WHERE NOT EXISTS (
            SELECT 1 FROM "word" w WHERE w.id = r.word
          )
        `,
      ]);

    const relationsCount = Number(cleanedRelationsCount);
    const reviewsCount = Number(cleanedReviewsCount);

    await this.auditService?.logAction({
      ...this.buildActorFields(actor),
      action: 'CLEANER_ORPHANED_RECORDS',
      targetType: 'SYSTEM_CLEANER',
      details: {
        cleanedRelationsCount: relationsCount,
        cleanedReviewsCount: reviewsCount,
      },
    });

    return {
      success: true,
      cleanedRelationsCount: relationsCount,
      cleanedReviewsCount: reviewsCount,
      message: 'Orphaned relation records cleaned successfully.',
    };
  }

  private async getOrCreateConfig() {
    return this.prisma.systemConfig.upsert({
      where: { id: 1 },
      create: { id: 1 },
      update: {},
    });
  }

  private serializeConfig(config: {
    isMaintenanceMode: boolean;
    isRegistrationOpen: boolean;
    rateLimit: number;
    corsEnabled: boolean;
    debugMode: boolean;
  }) {
    return {
      isMaintenanceMode: config.isMaintenanceMode,
      isRegistrationOpen: config.isRegistrationOpen,
      rateLimit: config.rateLimit,
      corsEnabled: config.corsEnabled,
      debugMode: config.debugMode,
    };
  }

  private async getDatabaseMetrics() {
    try {
      const [sizeRows, connectionRows] = await Promise.all([
        this.prisma.$queryRaw<Array<{ size_bytes: bigint }>>`
          SELECT pg_database_size(current_database()) AS size_bytes
        `,
        this.prisma.$queryRaw<Array<{ active_connections: bigint }>>`
          SELECT count(*) AS active_connections
          FROM pg_stat_activity
          WHERE datname = current_database()
        `,
      ]);
      return {
        status: 'Operational',
        shards: 1,
        activeConnections: Number(connectionRows[0]?.active_connections || 0),
        sizeMb: Number(
          (Number(sizeRows[0]?.size_bytes || 0n) / 1024 / 1024).toFixed(1),
        ),
      };
    } catch {
      return {
        status: 'Disrupted',
        shards: 1,
        activeConnections: 0,
        sizeMb: 0,
      };
    }
  }
}
