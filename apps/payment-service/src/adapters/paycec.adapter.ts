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

export interface PaycecConfig {
  merchantId: string;
  accessKey: string;
  secretKey: string;
  mode?: 'test' | 'production';
}

@Injectable()
export class PaycecAdapter implements PaymentGatewayAdapter {
  private config: PaycecConfig | null = null;
  private readonly testUrl: string = 'https://sandbox.paycec.com/v1';
  private readonly prodUrl: string = 'https://api.paycec.com/v1';

  constructor(private readonly httpService: HttpService) {}

  configure(config: PaycecConfig): void {
    this.config = config;
  }

  private getConfig(): PaycecConfig {
    if (!this.config) {
      throw new Error('Paycec adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getBaseUrl(): string {
    const config = this.getConfig();
    return config.mode === 'production' ? this.prodUrl : this.testUrl;
  }

  private generateSignature(data: any): string {
    const config = this.getConfig();
    const crypto = require('crypto');
    const signStr = Object.keys(data).sort().map(key => `${key}=${data[key]}`).join('&');
    return crypto.createHmac('sha256', config.secretKey).update(signStr).digest('hex');
  }

  private getHeaders() {
    const config = this.getConfig();
    return {
      'Content-Type': 'application/json',
      'X-Access-Key': config.accessKey,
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
      const orderId = `order_${Date.now()}`;

      const requestData = {
        merchant_order_id: orderId,
        amount: Math.round(parseFloat(data.amount)),
        currency: data.currency.toUpperCase(),
        description: data.description,
        payment_method: data.metadata?.payment_method || 'card',
        customer_email: data.metadata?.customer_email,
        customer_phone: data.metadata?.customer_phone,
        callback_url: data.metadata?.callback_url,
        return_url: data.metadata?.return_url,
      };

      const signature = this.generateSignature(requestData);

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/payments`,
          { ...requestData, signature },
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'success',
        transactionId: result.payment_id,
        gatewayTransactionId: result.payment_id,
        status: this.mapStatusToInternal(result.status),
        metadata: {
          payment_id: result.payment_id,
          payment_url: result.payment_url,
          qr_code: result.qr_code,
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
        amount: Math.round(parseFloat(data.amount)),
        reason: data.reason || 'Refund requested',
      };

      const signature = this.generateSignature(refundData);

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/refunds`,
          { ...refundData, signature },
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'success',
        refundId: result.refund_id,
        gatewayRefundId: result.refund_id,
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
    return `paycec_method_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      if (signature) {
        const computedSignature = this.generateSignature(payload);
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
      }

      return {
        eventType,
        transactionId: payload.payment_id,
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
    }
    return error.message || 'Unknown error occurred';
  }
}
