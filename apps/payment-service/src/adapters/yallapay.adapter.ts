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

export interface YallaPayConfig {
  apiKey: string;
  merchantId: string;
  mode?: 'test' | 'production';
}

@Injectable()
export class YallaPayAdapter implements PaymentGatewayAdapter {
  private config: YallaPayConfig | null = null;
  private readonly testUrl: string = 'https://sandbox.yallapay.com/api/v1';
  private readonly prodUrl: string = 'https://api.yallapay.com/api/v1';

  constructor(private readonly httpService: HttpService) {}

  configure(config: YallaPayConfig): void {
    this.config = config;
  }

  private getConfig(): YallaPayConfig {
    if (!this.config) {
      throw new Error('YallaPay adapter not configured. Call configure() first.');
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
      'Authorization': `Bearer ${config.apiKey}`,
      'X-Merchant-Id': config.merchantId,
    };
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      pending: 'pending',
      processing: 'pending',
      success: 'completed',
      completed: 'completed',
      failed: 'failed',
      cancelled: 'failed',
      refunded: 'refunded',
    };
    return statusMap[status.toLowerCase()] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const baseUrl = this.getBaseUrl();

      const requestData = {
        amount: parseFloat(data.amount),
        currency: data.currency.toUpperCase(),
        description: data.description,
        customer_id: data.customerId,
        payment_method: data.metadata?.payment_method || 'wallet',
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
        success: result.status === 'success' || result.status === 'completed',
        transactionId: result.id,
        gatewayTransactionId: result.id,
        status: this.mapStatusToInternal(result.status),
        metadata: {
          payment_id: result.id,
          qr_code: result.qr_code,
          payment_url: result.payment_url,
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
        amount: parseFloat(data.amount),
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
        success: result.status === 'success',
        refundId: result.id,
        gatewayRefundId: result.id,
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
    return `yallapay_method_${Date.now()}`;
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
