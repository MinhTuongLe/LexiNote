import {
  Controller,
  Get,
  Delete,
  Patch,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  ParseIntPipe,
  Req,
  Res,
} from '@nestjs/common';
import { FastifyReply } from 'fastify';
import { toCsv } from '../../common/export/csv.util';
import { DashboardWordsService } from './words.service';
import { JwtAuthGuard } from '../../client/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ExportWordsQueryDto } from './dto/export-words-query.dto';
import { ImportWordsDto } from './dto/import-words.dto';
import { TransferOwnershipDto } from './dto/transfer-ownership.dto';
import { AddWordRelationDto } from './dto/add-word-relation.dto';
import {
  CreateDashboardWordDto,
  UpdateDashboardWordDto,
} from './dto/update-word.dto';
import { WordListQueryDto } from './dto/word-list-query.dto';

type AdminRequest = {
  user?: { id?: number; userId?: number; email?: string };
  ip?: string;
};

@ApiTags('Dashboard Words')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('words')
export class DashboardWordsController {
  constructor(private readonly wordsService: DashboardWordsService) {}

  private extractActor(req?: AdminRequest) {
    if (!req?.user) return undefined;
    return {
      id: req.user.id ?? req.user.userId,
      email: req.user.email,
      ipAddress: req.ip,
    };
  }

  @Post()
  @ApiOperation({ summary: 'Create a single curated vocabulary entry' })
  async createWord(
    @Req() req: AdminRequest,
    @Body() body: CreateDashboardWordDto,
  ) {
    const actorId = req.user?.id ?? req.user?.userId ?? 0;
    return this.wordsService.createWord(actorId, body, this.extractActor(req));
  }

  @Post('import')
  @ApiOperation({ summary: 'Import glossary words for moderation' })
  async importWords(@Req() req: AdminRequest, @Body() body: ImportWordsDto) {
    const ownerId = req.user?.id ?? req.user?.userId ?? 0;
    return this.wordsService.importWords(ownerId, body, this.extractActor(req));
  }

  @Get('export')
  @ApiOperation({ summary: 'Export glossary items' })
  async exportWords(
    @Query() query: ExportWordsQueryDto,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    const words = await this.wordsService.exportWords(
      query.search,
      query.type,
      query.ownerId,
      query.moderationStatus,
    );
    if (query.format === 'json') return words;

    response.header('Content-Type', 'text/csv; charset=utf-8');
    response.header(
      'Content-Disposition',
      `attachment; filename="lexinote_export_words_${Date.now()}.csv"`,
    );
    return toCsv(
      [
        'id',
        'word',
        'meaningVi',
        'example',
        'type',
        'phonetic',
        'audioUrl',
        'moderationStatus',
        'flagReason',
        'rejectReason',
        'createdAt',
        'ownerId',
        'ownerName',
        'ownerEmail',
      ],
      words.map((word) => ({
        id: word.id,
        word: word.word,
        meaningVi: word.meaningVi,
        example: word.example,
        type: word.type,
        phonetic: word.phonetic,
        audioUrl: word.audioUrl,
        moderationStatus: word.moderationStatus,
        flagReason: word.flagReason,
        rejectReason: word.rejectReason,
        createdAt: word.createdAt,
        ownerId: word.ownerId,
        ownerName: word.ownerName,
        ownerEmail: word.ownerEmail,
      })),
    );
  }

  @Get('types')
  @ApiOperation({ summary: 'Get distinct glossary word types' })
  async getDistinctWordTypes() {
    return this.wordsService.getDistinctWordTypes();
  }

  @Get()
  @ApiOperation({ summary: 'Get all glossary items' })
  async getWords(@Query() query: WordListQueryDto) {
    return this.wordsService.getAllWords(
      query.page,
      query.limit,
      query.search,
      query.type,
      query.ownerId,
      query.moderationStatus,
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update word details' })
  async updateWord(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UpdateDashboardWordDto,
    @Req() req: AdminRequest,
  ) {
    return this.wordsService.updateWord(id, data, this.extractActor(req));
  }

  @Post(':id/reset-srs')
  @ApiOperation({ summary: 'Reset SRS progress for a word' })
  async resetWordSrs(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AdminRequest,
  ) {
    const actorId = req.user?.id ?? req.user?.userId;
    return this.wordsService.resetWordSrs(id, actorId, req.user?.email, req.ip);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove a word from global registry' })
  async deleteWord(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AdminRequest,
  ) {
    return this.wordsService.deleteWord(id, this.extractActor(req));
  }

  @Post(':id/relations')
  @ApiOperation({
    summary: 'Add a relation (synonym/antonym/collocation) to a word',
  })
  async addRelation(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: AddWordRelationDto,
    @Req() req: AdminRequest,
  ) {
    return this.wordsService.addRelation(
      id,
      body.type,
      body.value.trim(),
      this.extractActor(req),
    );
  }

  @Delete('relations/:relationId')
  @ApiOperation({ summary: 'Delete a word relation' })
  async deleteRelation(
    @Param('relationId', ParseIntPipe) relationId: number,
    @Req() req: AdminRequest,
  ) {
    return this.wordsService.deleteRelation(relationId, this.extractActor(req));
  }

  @Post(':id/transfer-ownership')
  @ApiOperation({ summary: 'Transfer a word to another user' })
  async transferOwnership(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: TransferOwnershipDto,
    @Req() req: AdminRequest,
  ) {
    return this.wordsService.transferOwnership(
      id,
      body.newOwnerId,
      this.extractActor(req),
    );
  }
}
