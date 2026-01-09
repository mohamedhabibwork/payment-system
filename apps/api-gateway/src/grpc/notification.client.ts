import { Injectable, OnModuleInit } from '@nestjs/common';
import { ClientGrpc, Client, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { firstValueFrom } from 'rxjs';

interface NotificationService {
  sendEmail(data: any): Promise<any>;
  sendWebhook(data: any): Promise<any>;
  sendPaymentConfirmation(data: any): Promise<any>;
  sendInvoiceDelivery(data: any): Promise<any>;
  sendSubscriptionRenewal(data: any): Promise<any>;
  sendTrialExpiration(data: any): Promise<any>;
}

@Injectable()
export class NotificationGrpcClient implements OnModuleInit {
  @Client({
    transport: Transport.GRPC,
    options: {
      package: 'notification',
      protoPath: join(__dirname, '../../../libs/proto/src/notification.proto'),
      url: process.env.NOTIFICATION_SERVICE_GRPC_URL || 'localhost:5007',
    },
  })
  private client: ClientGrpc;

  private notificationService: NotificationService;

  onModuleInit() {
    this.notificationService = this.client.getService<NotificationService>('NotificationService');
  }

  async sendEmail(data: any): Promise<any> {
    return firstValueFrom(this.notificationService.sendEmail(data) as any);
  }

  async sendWebhook(data: any): Promise<any> {
    return firstValueFrom(this.notificationService.sendWebhook(data) as any);
  }

  async sendPaymentConfirmation(data: any): Promise<any> {
    return firstValueFrom(this.notificationService.sendPaymentConfirmation(data) as any);
  }

  async sendInvoiceDelivery(data: any): Promise<any> {
    return firstValueFrom(this.notificationService.sendInvoiceDelivery(data) as any);
  }

  async sendSubscriptionRenewal(data: any): Promise<any> {
    return firstValueFrom(this.notificationService.sendSubscriptionRenewal(data) as any);
  }

  async sendTrialExpiration(data: any): Promise<any> {
    return firstValueFrom(this.notificationService.sendTrialExpiration(data) as any);
  }
}
