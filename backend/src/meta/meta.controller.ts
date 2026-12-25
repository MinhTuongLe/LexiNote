import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { WordService } from '../client/word/word.service';
import { JwtAuthGuard } from '../client/auth/jwt-auth.guard';
import type { AuthenticatedRequest } from '../common/types/request.types';

@ApiTags('Meta')
@Controller() // Under /api prefix -> /api
export class MetaController {
  constructor(private readonly wordService: WordService) {}

  @Get()
  @ApiOperation({ summary: 'Health check' })
  health() {
    return { status: 'ok', uptime: process.uptime() };
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('dashboard')
  @ApiOperation({ summary: 'Get dashboard stats' })
  async getDashboardStats(@Request() req: AuthenticatedRequest) {
    return this.wordService.getDashboardStats(req.user.userId);
  }
}
