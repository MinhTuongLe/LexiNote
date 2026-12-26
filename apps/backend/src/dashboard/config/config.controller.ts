import { Controller, Get, Patch, Body, UseGuards, Req } from '@nestjs/common';
import { DashboardConfigService, ConfigActor } from './config.service';
import { JwtAuthGuard } from '../../client/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UpdateConfigDto } from './dto/update-config.dto';

interface AdminRequest {
  user?: { id?: number; userId?: number; email?: string };
  ip?: string;
}

@ApiTags('Dashboard Config')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('config')
export class DashboardConfigController {
  constructor(private readonly configService: DashboardConfigService) {}

  private extractActor(req: AdminRequest): ConfigActor {
    return {
      id: req.user?.id ?? req.user?.userId,
      email: req.user?.email,
      ipAddress: req.ip,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get current system configuration' })
  getConfig() {
    return this.configService.getSystemConfig();
  }

  @Patch()
  @ApiOperation({ summary: 'Update system parameters' })
  updateConfig(@Body() body: UpdateConfigDto, @Req() req: AdminRequest) {
    return this.configService.updateConfig(body, this.extractActor(req));
  }
}
