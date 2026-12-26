import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Headers,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { WordService } from './word.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  ApiTags,
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
} from '@nestjs/swagger';
import { CreateWordDto } from './dto/create-word.dto';
import { UpdateWordDto } from './dto/update-word.dto';
import { AiExtractDto, AiLookupDto, TestAiKeyDto } from './dto/ai-extract.dto';
import { WordQueryDto } from './dto/word-query.dto';
import {
  BulkDeleteWordsDto,
  BulkImportWordsDto,
} from './dto/bulk-word-actions.dto';
import { ParseIntPipe } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../../common/types/request.types';

@ApiTags('Words')
@Controller('words') // Under /api prefix -> /api/words
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class WordController {
  constructor(private readonly wordService: WordService) {}

  @Post('ai-extract')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Extract vocabulary from English text' })
  @ApiHeader({
    name: 'X-AI-Api-Key',
    required: false,
    description:
      'Optional user-provided AI API key (BYOK for Gemini, OpenAI, Groq, or OpenRouter). Never logged or persisted.',
  })
  @ApiHeader({
    name: 'X-Gemini-Api-Key',
    required: false,
    description:
      'Legacy alias for X-AI-Api-Key (backward compatibility for Gemini BYOK). Never logged or persisted.',
  })
  async aiExtract(
    @Body() body: AiExtractDto,
    @Headers('x-ai-api-key') userAiApiKey?: string,
    @Headers('x-gemini-api-key') legacyGeminiApiKey?: string,
  ) {
    const resolvedApiKey =
      typeof userAiApiKey === 'string' && userAiApiKey.trim()
        ? userAiApiKey
        : typeof legacyGeminiApiKey === 'string'
          ? legacyGeminiApiKey
          : undefined;
    return this.wordService.extractVocabulary(body.text, body.maxWords, {
      provider: body.provider,
      apiKey: resolvedApiKey,
      model: body.model,
    });
  }

  @Post('ai-test')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Test connectivity of a personal BYOK AI API key' })
  @ApiHeader({
    name: 'X-AI-Api-Key',
    required: false,
    description:
      'User-provided AI API key to validate (never logged or persisted).',
  })
  @ApiHeader({
    name: 'X-Gemini-Api-Key',
    required: false,
    description: 'Legacy alias for X-AI-Api-Key.',
  })
  async testAiKey(
    @Body() body: TestAiKeyDto,
    @Headers('x-ai-api-key') userAiApiKey?: string,
    @Headers('x-gemini-api-key') legacyGeminiApiKey?: string,
  ) {
    const resolvedApiKey =
      typeof userAiApiKey === 'string' && userAiApiKey.trim()
        ? userAiApiKey
        : typeof legacyGeminiApiKey === 'string'
          ? legacyGeminiApiKey
          : undefined;
    return this.wordService.testAiConnection({
      provider: body.provider,
      apiKey: resolvedApiKey,
      model: body.model,
    });
  }

  @Post('ai-lookup')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Look up a single English word or phrase using BYOK AI for natural Vietnamese meaning and example',
  })
  @ApiHeader({
    name: 'X-AI-Api-Key',
    required: false,
    description:
      'Optional user-provided AI API key (BYOK). Never logged or persisted.',
  })
  @ApiHeader({
    name: 'X-Gemini-Api-Key',
    required: false,
    description: 'Legacy alias for X-AI-Api-Key.',
  })
  async aiLookup(
    @Body() body: AiLookupDto,
    @Headers('x-ai-api-key') userAiApiKey?: string,
    @Headers('x-gemini-api-key') legacyGeminiApiKey?: string,
  ) {
    const resolvedApiKey =
      typeof userAiApiKey === 'string' && userAiApiKey.trim()
        ? userAiApiKey
        : typeof legacyGeminiApiKey === 'string'
          ? legacyGeminiApiKey
          : undefined;
    return this.wordService.lookupWordWithAi(body.word, {
      contextSentence: body.contextSentence,
      provider: body.provider,
      apiKey: resolvedApiKey,
      model: body.model,
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a new word' })
  async create(
    @Request() req: AuthenticatedRequest,
    @Body() body: CreateWordDto,
  ) {
    return this.wordService.create(req.user.userId, body);
  }

  @Get()
  @ApiOperation({ summary: 'List all words for current user' })
  async find(
    @Request() req: AuthenticatedRequest,
    @Query() query: WordQueryDto,
  ) {
    return this.wordService.find(req.user.userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single word detail' })
  async findOne(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.wordService.findOne(req.user.userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a word' })
  async update(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateWordDto,
  ) {
    return this.wordService.update(req.user.userId, id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a word' })
  async destroy(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.wordService.destroy(req.user.userId, id);
  }

  @Post('delete-bulk')
  @ApiOperation({ summary: 'Bulk delete words' })
  async destroyBulk(
    @Request() req: AuthenticatedRequest,
    @Body() body: BulkDeleteWordsDto,
  ) {
    return this.wordService.destroyBulk(req.user.userId, body.wordIds);
  }

  @Post('import')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Bulk import words' })
  async importBulk(
    @Request() req: AuthenticatedRequest,
    @Body() body: BulkImportWordsDto,
  ) {
    return this.wordService.importBulk(req.user.userId, body.words);
  }
}
