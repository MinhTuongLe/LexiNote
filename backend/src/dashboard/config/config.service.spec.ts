import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { DashboardConfigService } from './config.service';

describe('DashboardConfigService', () => {
  const upsert = jest.fn();
  const update = jest.fn();
  const logAction = jest.fn();

  const prisma = {
    systemConfig: { upsert, update },
    $queryRaw: jest.fn(),
  } as unknown as PrismaService;
  const configService = { get: jest.fn() } as unknown as ConfigService;
  const auditService = { logAction } as unknown as AuditService;

  let service: DashboardConfigService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new DashboardConfigService(prisma, configService, auditService);
  });

  it('applies debugMode to NestJS Logger.overrideLogger when updated', async () => {
    const overrideSpy = jest
      .spyOn(Logger, 'overrideLogger')
      .mockImplementation(() => undefined);

    upsert.mockResolvedValue({
      id: 1,
      isMaintenanceMode: false,
      isRegistrationOpen: true,
      rateLimit: 100,
      corsEnabled: true,
      debugMode: false,
    });
    update.mockResolvedValue({
      id: 1,
      isMaintenanceMode: false,
      isRegistrationOpen: true,
      rateLimit: 100,
      corsEnabled: true,
      debugMode: true,
    });

    await service.updateConfig({ debugMode: true });

    expect(overrideSpy).toHaveBeenCalledWith([
      'error',
      'warn',
      'log',
      'debug',
      'verbose',
    ]);
    overrideSpy.mockRestore();
  });
});
