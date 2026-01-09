import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import {
  PaymentGatewayAdapter,
  PaymentRequest,
  PaymentResult,
  RefundRequest,
  RefundResult,
  PaymentMethodData,
  WebhookEvent,
} from './payment-gateway.interface';

export interface PayrexxConfig {
  instance: string;
  apiKey: string;
  mode?: 'test' | 'production';
}

@Injectable()
export class PayrexxAdapter implements PaymentGatewayAdapter {
  private config: PayrexxConfig | null = null;

  constructor(private readonly httpService: HttpService) {}

  configure(config: PayrexxConfig): void {
    this.config = config;
  }

  private getConfig(): PayrexxConfig {
    if (!this.config) {
      throw new Error('Payrexx adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getBaseUrl(): string {
    const config = this.getConfig();
    return `https://${config.instance}.payrexx.com/api/v1`;
  }

  private getHeaders() {
    return {
      'Content-Type': 'application/json',
    };
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      waiting: 'pending',
      confirmed: 'completed',
      authorized: 'authorized',
      reserved: 'authorized',
      cancelled: 'failed',
      declined: 'failed',
      error: 'failed',
      refunded: 'refunded',
    };
    return statusMap[status.toLowerCase()] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const baseUrl = this.getBaseUrl();

      const requestData = {
        instance: config.instance,
        apiKey: config.apiKey,
        amount: Math.round(parseFloat(data.amount) * 100),
        currency: data.currency.toUpperCase(),
        purpose: data.description || 'Payment',
        successRedirectUrl: data.metadata?.success_url,
        failedRedirectUrl: data.metadata?.failed_url,
        cancelRedirectUrl: data.metadata?.cancel_url,
        skipResultPage: data.metadata?.skip_result_page || false,
        fields: {
          email: {
            value: data.metadata?.customer_email,
            mandatory: true,
          },
        },
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/Gateway/`,
          requestData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: false, // Pending until completed
        transactionId: result.data[0].id.toString(),
        gatewayTransactionId: result.data[0].hash,
        status: 'pending',
        metadata: {
          gateway_id: result.data[0].id,
          hash: result.data[0].hash,
          link: result.data[0].link,
        },
      };
    } catch (error: any) {
      return {
        success: false,
        transactionId: '',
        gatewayTransactionId: '',
        status: 'failed',
        message: this.extractErrorMessage(error),
      };
    }
  }

  async refundPayment(data: RefundRequest): Promise<RefundResult> {
    try {
      const config = this.getConfig();
      const baseUrl = this.getBaseUrl();

      const refundData = {
        instance: config.instance,
        apiKey: config.apiKey,
        id: data.transactionId,
        amount: Math.round(parseFloat(data.amount) * 100),
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/Transaction/refund/`,
          refundData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'success',
        refundId: result.data?.id || '',
        gatewayRefundId: result.data?.id || '',
        status: result.status === 'success' ? 'completed' : 'failed',
      };
    } catch (error: any) {
      return {
        success: false,
        refundId: '',
        gatewayRefundId: '',
        status: 'failed',
        message: this.extractErrorMessage(error),
      };
    }
  }

  async createPaymentMethod(data: PaymentMethodData): Promise<string> {
    return `payrexx_method_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      const transaction = payload.transaction || payload;
      const status = this.mapStatusToInternal(transaction.status);
      
      let eventType = 'payment.updated';
      if (status === 'completed') {
        eventType = 'payment.confirmed';
      } else if (status === 'failed') {
        eventType = 'payment.failed';
      } else if (status === 'refunded') {
        eventType = 'payment.refunded';
      }

      return {
        eventType,
        transactionId: transaction.id?.toString() || transaction.invoice?.referenceId,
        status,
        payload,
        timestamp: new Date(transaction.time || Date.now()),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  private extractErrorMessage(error: any): string {
    if (error.response?.data) {
      const errorData = error.response.data;
      if (errorData.message) {
        return errorData.message;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
