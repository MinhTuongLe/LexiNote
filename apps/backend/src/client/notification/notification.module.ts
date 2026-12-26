import { Module } from '@nestjs/common';
import {
  NotificationController,
  NotificationDispatchController,
} from './notification.controller';
import { NotificationService } from './notification.service';

@Module({
  controllers: [NotificationController, NotificationDispatchController],
  providers: [NotificationService],
  exports: [NotificationService],
})
export class NotificationModule {}
