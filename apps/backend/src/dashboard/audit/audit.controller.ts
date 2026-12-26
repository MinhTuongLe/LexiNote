import {
  Controller,
  Get,
  Post,
  Delete,
  Query,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
  Res,
} from '@nestjs/common';
import { FastifyReply } from 'fastify';
import { AuditService, type AuditActor } from './audit.service';
import { JwtAuthGuard } from '../../client/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { toCsv } from '../../common/export/csv.util';
import {
  ExportArchiveQueryDto,
  ExportAuditQueryDto,
} from './dto/export-audit-query.dto';
import {
  AuditListQueryDto,
  ArchiveListQueryDto,
} from './dto/audit-list-query.dto';

type AdminRequest = {
  user?: { id?: number; userId?: number; email?: string };
  ip?: string;
};

@ApiTags('Dashboard Audit')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  private extractActor(req?: AdminRequest): AuditActor | undefined {
    if (!req?.user) return undefined;
    return {
      id: req.user.id ?? req.user.userId,
      email: req.user.email,
      ipAddress: req.ip,
    };
  }

  @Get('logs/export')
  @ApiOperation({ summary: 'Export system audit logs' })
  async exportLogs(
    @Query() query: ExportAuditQueryDto,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    const logs = await this.auditService.exportAuditLogs(
      query.search,
      query.action,
      query.targetType,
      query.startDate,
      query.endDate,
    );
    response.header('Content-Type', 'text/csv; charset=utf-8');
    response.header(
      'Content-Disposition',
      `attachment; filename="lexinote_export_audit_${Date.now()}.csv"`,
    );
    return toCsv(
      [
        'id',
        'actorId',
        'actorEmail',
        'action',
        'targetType',
        'targetId',
        'details',
        'ipAddress',
        'createdAt',
      ],
      logs,
    );
  }

  @Get('archives/export')
  @ApiOperation({ summary: 'Export archived database records' })
  async exportArchives(
    @Query() query: ExportArchiveQueryDto,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    const archives = await this.auditService.exportArchiveLogs(
      query.search,
      query.model,
    );
    response.header('Content-Type', 'text/csv; charset=utf-8');
    response.header(
      'Content-Disposition',
      `attachment; filename="lexinote_export_archives_${Date.now()}.csv"`,
    );
    return toCsv(
      ['id', 'fromModel', 'originalRecordId', 'originalRecord', 'createdAt'],
      archives,
    );
  }

  @Get('logs')
  @ApiOperation({ summary: 'Get system audit trail logs' })
  async getAuditLogs(@Query() query: AuditListQueryDto) {
    return this.auditService.getAuditLogs(
      query.page,
      query.limit,
      query.search,
      query.action,
      query.targetType,
      query.startDate,
      query.endDate,
    );
  }

  @Get('archives')
  @ApiOperation({ summary: 'Get archived database records' })
  async getArchiveLogs(@Query() query: ArchiveListQueryDto) {
    return this.auditService.getArchiveLogs(
      query.page,
      query.limit,
      query.search,
      query.model,
    );
  }

  @Post('archives/:id/restore')
  @ApiOperation({ summary: 'Restore archived record back to live database' })
  async restoreArchive(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AdminRequest,
  ) {
    return this.auditService.restoreArchiveRecord(id, this.extractActor(req));
  }

  @Delete('archives/:id')
  @ApiOperation({ summary: 'Permanently delete archived record' })
  async deleteArchive(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AdminRequest,
  ) {
    return this.auditService.deleteArchiveRecord(id, this.extractActor(req));
  }
}
