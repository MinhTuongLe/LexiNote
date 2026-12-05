import { Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../../client/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { ConfigActor, DashboardConfigService } from './config.service';

interface AdminRequest {
  user?: { id?: number; userId?: number; email?: string };
  ip?: string;
}

@ApiTags('Dashboard Cleaners')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('cleaners')
export class CleanersController {
  constructor(private readonly configService: DashboardConfigService) {}

  private extractActor(req: AdminRequest): ConfigActor {
    return {
      id: req.user?.id ?? req.user?.userId,
      email: req.user?.email,
      ipAddress: req.ip,
    };
  }

  @Post('expired-tokens')
  @ApiOperation({ summary: 'Purge expired refresh tokens' })
  purgeExpiredTokens(@Req() req: AdminRequest) {
    return this.configService.purgeExpiredTokens(this.extractActor(req));
  }

  @Post('orphaned-records')
  @ApiOperation({ summary: 'Clean orphaned relation and review records' })
  cleanOrphanedRecords(@Req() req: AdminRequest) {
    return this.configService.cleanOrphanedRecords(this.extractActor(req));
  }
}
