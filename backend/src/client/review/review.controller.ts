import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { ReviewService } from './review.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UpdateReviewDto } from './dto/update-review.dto';
import { WordIdsDto } from './dto/word-ids.dto';
import { StudyStatsQueryDto } from './dto/study-stats-query.dto';

@ApiTags('Reviews')
@Controller('reviews') // Under /api prefix -> /api/reviews
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Get('due')
  @ApiOperation({
    summary: 'Get due words (or weak/specific words) for review',
  })
  async getDueWords(
    @Request() req: any,
    @Query('mode') mode?: string,
    @Query('wordId') wordId?: string,
  ) {
    const parsedWordId = wordId ? Number(wordId) : undefined;
    const validWordId =
      parsedWordId !== undefined &&
      Number.isInteger(parsedWordId) &&
      parsedWordId > 0
        ? parsedWordId
        : undefined;
    return this.reviewService.getDueWords(req.user.userId, mode, validWordId);
  }

  @Post('update')
  @ApiOperation({ summary: 'Update SRS after session' })
  async updateSRS(@Request() req: any, @Body() body: UpdateReviewDto) {
    return this.reviewService.updateSRS(
      req.user.userId,
      body.reviewId,
      body.quality,
    );
  }

  @Post('game-session')
  @ApiOperation({ summary: 'Record study activity from minigames' })
  async recordGameSession(@Request() req: any, @Body() body: WordIdsDto) {
    return this.reviewService.recordGameSession(req.user.userId, body.wordIds);
  }

  @Post('reset')
  @ApiOperation({ summary: 'Reset progress for multiple words' })
  async resetBulk(@Request() req: any, @Body() body: WordIdsDto) {
    return this.reviewService.resetBulk(req.user.userId, body.wordIds);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get study statistics and streak' })
  async getStats(@Request() req: any, @Query() query: StudyStatsQueryDto) {
    return this.reviewService.getStudyStats(
      req.user.userId,
      query.year,
      query.month,
    );
  }
}
