import {
  Body,
  Controller,
  Get,
  Optional,
  Param,
  ParseIntPipe,
  Post,
  Patch,
  Delete,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../../client/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { DeckService } from '../../client/deck/deck.service';
import { AuditService } from '../audit/audit.service';
import { CreateDeckDto } from './dto/create-deck.dto';
import { DeckQueryDto } from '../../client/deck/dto/deck-query.dto';
import { ImportDeckDto } from '../../client/deck/dto/import-deck.dto';
import { UpdateDeckDto } from './dto/update-deck.dto';

interface AuthenticatedRequest {
  user: { userId: number; email?: string };
  ip?: string;
}

@ApiTags('Dashboard Decks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('decks')
export class DeckAdminController {
  constructor(
    private readonly deckService: DeckService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a curated vocabulary deck' })
  async create(
    @Body() body: CreateDeckDto,
    @Request() request: AuthenticatedRequest,
  ) {
    const result = await this.deckService.create(body, request.user.userId);
    await this.auditService?.logAction({
      actorId: request.user.userId,
      actorEmail: request.user.email,
      action: 'DECK_CREATE',
      targetType: 'DECK',
      targetId: String(result.data.id),
      details: {
        title: body.title,
        category: body.category || 'GENERAL',
        wordCount: body.words?.length ?? 0,
      },
      ipAddress: request.ip,
    });
    return result;
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a curated vocabulary deck' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateDeckDto,
    @Request() request: AuthenticatedRequest,
  ) {
    const result = await this.deckService.update(id, body);
    await this.auditService?.logAction({
      actorId: request.user.userId,
      actorEmail: request.user.email,
      action: 'DECK_UPDATE',
      targetType: 'DECK',
      targetId: String(id),
      details: {
        updatedFields: Object.keys(body),
      },
      ipAddress: request.ip,
    });
    return result;
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a curated vocabulary deck' })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Request() request: AuthenticatedRequest,
  ) {
    const result = await this.deckService.remove(id);
    await this.auditService?.logAction({
      actorId: request.user.userId,
      actorEmail: request.user.email,
      action: 'DECK_DELETE',
      targetType: 'DECK',
      targetId: String(id),
      ipAddress: request.ip,
    });
    return result;
  }

  @Get('curated')
  @ApiOperation({
    summary: 'List curated vocabulary decks (backward compatibility & admin)',
  })
  listCurated(@Query() query: DeckQueryDto) {
    return this.deckService.listCurated(query.category, query.search);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a curated vocabulary deck' })
  getById(@Param('id', ParseIntPipe) id: number) {
    return this.deckService.getById(id, true);
  }

  @Post(':id/import')
  @ApiOperation({ summary: 'Import deck words into the current library' })
  import(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ImportDeckDto,
    @Request() request: { user: { userId: number } },
  ) {
    return this.deckService.importToLibrary(
      id,
      request.user.userId,
      body.words,
    );
  }
}
