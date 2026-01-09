import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { NotificationService } from './notification.service';

@Controller()
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @GrpcMethod('NotificationService', 'SendEmail')
  async sendEmail(data: any) {
    return this.notificationService.sendEmail(data);
  }

  @GrpcMethod('NotificationService', 'SendWebhook')
  async sendWebhook(data: any) {
    return this.notificationService.sendWebhook(data);
  }

  @GrpcMethod('NotificationService', 'SendPaymentConfirmation')
  async sendPaymentConfirmation(data: any) {
    return this.notificationService.sendPaymentConfirmation(data);
  }

  @GrpcMethod('NotificationService', 'SendInvoiceDelivery')
  async sendInvoiceDelivery(data: any) {
    return this.notificationService.sendInvoiceDelivery(data);
  }

  @GrpcMethod('NotificationService', 'SendSubscriptionRenewal')
  async sendSubscriptionRenewal(data: any) {
    return this.notificationService.sendSubscriptionRenewal(data);
  }

  @GrpcMethod('NotificationService', 'SendTrialExpiration')
  async sendTrialExpiration(data: any) {
    return this.notificationService.sendTrialExpiration(data);
  }
}
