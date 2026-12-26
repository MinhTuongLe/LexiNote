import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../common/types/request.types';
import {
  DispatchRemindersDto,
  GetNotificationsQueryDto,
  SubscribePushDto,
  UnsubscribePushDto,
} from './dto/notification.dto';
import { NotificationService } from './notification.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  @ApiOperation({
    summary: 'List paginated in-app notifications for current user',
  })
  async listNotifications(
    @Request() req: AuthenticatedRequest,
    @Query() query: GetNotificationsQueryDto,
  ) {
    return this.notificationService.listNotifications(req.user.userId, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification count for Navbar badge' })
  async getUnreadCount(@Request() req: AuthenticatedRequest) {
    return this.notificationService.getUnreadCount(req.user.userId);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  async markAllRead(@Request() req: AuthenticatedRequest) {
    return this.notificationService.markAllRead(req.user.userId);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a single notification as read' })
  async markRead(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.notificationService.markRead(req.user.userId, id);
  }

  @Delete('read')
  @ApiOperation({ summary: 'Clear all read notifications' })
  async clearRead(@Request() req: AuthenticatedRequest) {
    return this.notificationService.clearReadNotifications(req.user.userId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a single notification' })
  async deleteNotification(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.notificationService.deleteNotification(req.user.userId, id);
  }

  @Get('push/config')
  @ApiOperation({ summary: 'Get Web Push VAPID public key configuration' })
  getPushConfig() {
    return this.notificationService.getPushConfig();
  }

  @Get('push/subscriptions')
  @ApiOperation({ summary: 'List registered push devices for current user' })
  async listSubscriptions(@Request() req: AuthenticatedRequest) {
    return this.notificationService.listSubscriptions(req.user.userId);
  }

  @Post('push/subscribe')
  @ApiOperation({ summary: 'Register or update a Web Push subscription' })
  async subscribePush(
    @Request() req: AuthenticatedRequest,
    @Body() dto: SubscribePushDto,
  ) {
    return this.notificationService.subscribePush(req.user.userId, dto);
  }

  @Post('push/unsubscribe')
  @ApiOperation({ summary: 'Remove a Web Push subscription by endpoint' })
  async unsubscribePush(
    @Request() req: AuthenticatedRequest,
    @Body() dto: UnsubscribePushDto,
  ) {
    return this.notificationService.unsubscribePushByEndpoint(
      req.user.userId,
      dto.endpoint,
    );
  }

  @Delete('push/subscriptions/:id')
  @ApiOperation({ summary: 'Remove a registered push device by ID' })
  async deleteSubscription(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.notificationService.deleteSubscription(req.user.userId, id);
  }

  @Post('push/test')
  @ApiOperation({
    summary: 'Create and deliver a test notification to current user',
  })
  async sendTest(
    @Request() req: AuthenticatedRequest,
    @Headers('accept-language') acceptLang?: string,
  ) {
    return this.notificationService.sendTestNotification(
      req.user.userId,
      acceptLang,
    );
  }
}

@ApiTags('Notifications Internal')
@Controller('notifications')
export class NotificationDispatchController {
  constructor(private readonly notificationService: NotificationService) {}

  @Post('dispatch')
  @ApiOperation({
    summary:
      'Dispatch hourly study reminder notifications (protected by X-Cron-Secret)',
  })
  async dispatchReminders(
    @Headers('x-cron-secret') cronSecret: string | undefined,
    @Body() dto: DispatchRemindersDto,
  ) {
    this.notificationService.assertValidCronSecret(cronSecret);
    return this.notificationService.dispatchScheduledReminders(dto);
  }
}
