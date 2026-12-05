import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DashboardConfigService } from '../../dashboard/config/config.service';

@Injectable()
export class SystemMaintenanceGuard implements CanActivate {
  private readonly logger = new Logger(SystemMaintenanceGuard.name);

  constructor(private readonly configService: DashboardConfigService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<{ url?: string; method?: string }>();
    const rawUrl = request.url || '';
    const pathname = rawUrl.split('?')[0];

    const isDashboardPath =
      pathname === '/api/v1/dashboard' ||
      pathname.startsWith('/api/v1/dashboard/') ||
      pathname === '/v1/dashboard' ||
      pathname.startsWith('/v1/dashboard/');

    if (request.method === 'OPTIONS' || isDashboardPath) {
      return true;
    }

    try {
      const { isMaintenanceMode } = await this.configService.getFlags();
      if (isMaintenanceMode) {
        throw new ServiceUnavailableException(
          'System is currently undergoing scheduled maintenance. Please check back later.',
        );
      }
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      this.logger.warn(
        `Failed to check maintenance mode flag: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return true;
  }
}
