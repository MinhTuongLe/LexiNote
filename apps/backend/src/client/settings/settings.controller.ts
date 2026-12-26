import {
  Controller,
  Get,
  Patch,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { SettingsService } from './settings.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import type { AuthenticatedRequest } from '../../common/types/request.types';

@ApiTags('Settings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @ApiOperation({ summary: 'Get current user settings' })
  async getSettings(@Request() req: AuthenticatedRequest) {
    return this.settingsService.getSettings(req.user.userId);
  }

  @Patch()
  @ApiOperation({ summary: 'Update user settings' })
  async updateSettings(
    @Request() req: AuthenticatedRequest,
    @Body() body: UpdateSettingsDto,
  ) {
    return this.settingsService.updateSettings(req.user.userId, body);
  }

  @Patch('deactivate')
  @ApiOperation({ summary: 'Deactivate account and wipe all data' })
  async deactivateAccount(@Request() req: AuthenticatedRequest) {
    return this.settingsService.deactivateAccount(req.user.userId);
  }
}
