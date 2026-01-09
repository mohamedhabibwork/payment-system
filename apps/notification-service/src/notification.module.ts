import { Module } from '@nestjs/common';
import { AppConfigModule } from '@app/config';
import { NotificationController } from './notification.controller';
import { NotificationService } from './notification.service';
import { EmailService } from './email.service';
import { WebhookService } from './webhook.service';

@Module({
  imports: [AppConfigModule],
  controllers: [NotificationController],
  providers: [NotificationService, EmailService, WebhookService],
})
export class NotificationModule {}
