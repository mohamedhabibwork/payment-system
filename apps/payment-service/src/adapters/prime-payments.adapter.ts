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

export interface PrimePaymentsConfig {
  apiKey: string;
  merchantId: string;
  mode?: 'test' | 'production';
}

@Injectable()
export class PrimePaymentsAdapter implements PaymentGatewayAdapter {
  private config: PrimePaymentsConfig | null = null;
  private readonly testUrl: string = 'https://test-api.primepayments.io/v1';
  private readonly prodUrl: string = 'https://api.primepayments.io/v1';

  constructor(private readonly httpService: HttpService) {}

  configure(config: PrimePaymentsConfig): void {
    this.config = config;
  }

  private getConfig(): PrimePaymentsConfig {
    if (!this.config) {
      throw new Error('Prime Payments adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getBaseUrl(): string {
    const config = this.getConfig();
    return config.mode === 'production' ? this.prodUrl : this.testUrl;
  }

  private getHeaders() {
    const config = this.getConfig();
    return {
      'Content-Type': 'application/json',
      'X-API-Key': config.apiKey,
    };
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      pending: 'pending',
      processing: 'pending',
      succeeded: 'completed',
      failed: 'failed',
      cancelled: 'failed',
      refunded: 'refunded',
    };
    return statusMap[status.toLowerCase()] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const baseUrl = this.getBaseUrl();

      const requestData = {
        merchant_id: config.merchantId,
        amount: Math.round(parseFloat(data.amount) * 100),
        currency: data.currency.toUpperCase(),
        description: data.description,
        customer_email: data.metadata?.customer_email,
        customer_phone: data.metadata?.customer_phone,
        payment_method: data.metadata?.payment_method || 'card',
        callback_url: data.metadata?.callback_url,
        return_url: data.metadata?.return_url,
        metadata: data.metadata,
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/payments`,
          requestData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'succeeded',
        transactionId: result.id,
        gatewayTransactionId: result.id,
        status: this.mapStatusToInternal(result.status),
        metadata: {
          payment_id: result.id,
          payment_url: result.payment_url,
          status: result.status,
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
      const baseUrl = this.getBaseUrl();

      const refundData = {
        payment_id: data.transactionId,
        amount: Math.round(parseFloat(data.amount) * 100),
        reason: data.reason || 'Refund requested',
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/refunds`,
          refundData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'succeeded',
        refundId: result.id,
        gatewayRefundId: result.id,
        status: result.status === 'succeeded' ? 'completed' : 'failed',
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
    return `prime_token_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      if (signature) {
        const config = this.getConfig();
        const crypto = require('crypto');
        const computedSignature = crypto
          .createHmac('sha256', config.apiKey)
          .update(JSON.stringify(payload))
          .digest('hex');

        if (computedSignature !== signature) {
          throw new Error('Invalid webhook signature');
        }
      }

      const status = this.mapStatusToInternal(payload.status);
      
      let eventType = 'payment.updated';
      if (status === 'completed') {
        eventType = 'payment.completed';
      } else if (status === 'failed') {
        eventType = 'payment.failed';
      } else if (status === 'refunded') {
        eventType = 'payment.refunded';
      }

      return {
        eventType,
        transactionId: payload.id || payload.payment_id,
        status,
        payload,
        timestamp: new Date(payload.created_at || Date.now()),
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
      if (errorData.error) {
        return errorData.error;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
