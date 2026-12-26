import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Body,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../../client/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { BatchApproveDto, BatchRejectDto } from './dto/batch-approve.dto';
import { RejectWordDto, RequestEditDto } from './dto/moderation-action.dto';
import { ModerationQueryDto } from './dto/moderation-query.dto';
import { ModerationService, type ModerationActor } from './moderation.service';

type AuthRequest = {
  user?: { id?: number; userId?: number; email?: string };
  ip?: string;
};

@ApiTags('Dashboard Moderation')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('moderation')
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  private extractActor(req?: AuthRequest): ModerationActor | undefined {
    if (!req?.user) return undefined;
    return {
      id: req.user.userId ?? req.user.id,
      email: req.user.email,
      ipAddress: req.ip,
    };
  }

  @Get('pending')
  @ApiOperation({ summary: 'Get words pending moderation' })
  getPending(@Query() query: ModerationQueryDto) {
    return this.moderationService.getPending(query);
  }

  @Post('batch-approve')
  @ApiOperation({ summary: 'Approve words in bulk' })
  batchApprove(@Body() body: BatchApproveDto, @Req() req: AuthRequest) {
    return this.moderationService.batchApprove(
      body.wordIds,
      this.extractActor(req),
    );
  }

  @Post('batch-reject')
  @ApiOperation({ summary: 'Reject words in bulk' })
  batchReject(@Body() body: BatchRejectDto, @Req() req: AuthRequest) {
    return this.moderationService.batchReject(
      body.wordIds,
      body.reason,
      this.extractActor(req),
    );
  }

  @Post(':id/approve')
  @ApiOperation({ summary: 'Approve a moderated word' })
  approve(@Param('id', ParseIntPipe) id: number, @Req() req: AuthRequest) {
    return this.moderationService.approve(id, this.extractActor(req));
  }

  @Post(':id/reject')
  @ApiOperation({ summary: 'Reject a moderated word' })
  reject(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: RejectWordDto,
    @Req() req: AuthRequest,
  ) {
    return this.moderationService.reject(
      id,
      body.reason,
      this.extractActor(req),
    );
  }

  @Post(':id/request-edit')
  @ApiOperation({ summary: 'Request changes to a word submission' })
  requestEdit(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: RequestEditDto,
    @Req() req: AuthRequest,
  ) {
    return this.moderationService.requestEdit(
      id,
      body.note,
      this.extractActor(req),
    );
  }
}
