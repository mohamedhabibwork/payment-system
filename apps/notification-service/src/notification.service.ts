import { Injectable } from '@nestjs/common';
import { EmailService } from './email.service';
import { WebhookService } from './webhook.service';

@Injectable()
export class NotificationService {
  constructor(
    private readonly emailService: EmailService,
    private readonly webhookService: WebhookService,
  ) {}

  async sendEmail(data: any) {
    try {
      const success = await this.emailService.sendEmail(
        data.to,
        data.subject,
        data.template_name,
        JSON.parse(data.template_data || '{}'),
      );

      return {
        success,
        message: success ? 'Email sent successfully' : 'Email sending failed',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async sendWebhook(data: any) {
    try {
      const result = await this.webhookService.deliverWebhook(
        data.endpoint,
        data.event_type,
        JSON.parse(data.payload),
        data.secret_key,
      );

      return {
        success: result.success,
        status_code: result.statusCode || 0,
        message: result.error || 'Webhook delivered successfully',
      };
    } catch (error: any) {
      return {
        success: false,
        status_code: 0,
        message: error.message,
      };
    }
  }

  async sendPaymentConfirmation(data: any) {
    try {
      const success = await this.emailService.sendPaymentConfirmation(
        data.to,
        JSON.parse(data.data),
      );

      return {
        success,
        message: success ? 'Payment confirmation sent' : 'Failed to send confirmation',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async sendInvoiceDelivery(data: any) {
    try {
      const success = await this.emailService.sendInvoiceDelivery(
        data.to,
        JSON.parse(data.data),
      );

      return {
        success,
        message: success ? 'Invoice delivered' : 'Failed to deliver invoice',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async sendSubscriptionRenewal(data: any) {
    try {
      const success = await this.emailService.sendSubscriptionRenewal(
        data.to,
        JSON.parse(data.data),
      );

      return {
        success,
        message: success ? 'Renewal notice sent' : 'Failed to send renewal notice',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  async sendTrialExpiration(data: any) {
    try {
      const success = await this.emailService.sendTrialExpiration(
        data.to,
        JSON.parse(data.data),
      );

      return {
        success,
        message: success ? 'Trial expiration notice sent' : 'Failed to send notice',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
