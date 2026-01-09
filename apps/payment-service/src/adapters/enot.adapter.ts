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

export interface EnotConfig {
  shopId: string;
  secretKey: string;
  secretKey2?: string;
  mode?: 'test' | 'production';
}

@Injectable()
export class EnotAdapter implements PaymentGatewayAdapter {
  private config: EnotConfig | null = null;
  private readonly baseUrl: string = 'https://api.enot.io';

  constructor(private readonly httpService: HttpService) {}

  configure(config: EnotConfig): void {
    this.config = config;
  }

  private getConfig(): EnotConfig {
    if (!this.config) {
      throw new Error('Enot adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private generateSignature(orderId: string, amount: string): string {
    const config = this.getConfig();
    const crypto = require('crypto');
    const data = `${config.shopId}:${amount}:${config.secretKey}:${orderId}`;
    return crypto.createHash('md5').update(data).digest('hex');
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      success: 'completed',
      paid: 'completed',
      pending: 'pending',
      expired: 'failed',
      error: 'failed',
    };
    return statusMap[status.toLowerCase()] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const orderId = `order_${Date.now()}`;
      const amount = parseFloat(data.amount).toFixed(2);

      // Enot uses a payment form, not a direct API
      const paymentUrl = new URL('https://enot.io/pay');
      paymentUrl.searchParams.append('m', config.shopId);
      paymentUrl.searchParams.append('oa', amount);
      paymentUrl.searchParams.append('o', orderId);
      paymentUrl.searchParams.append('s', this.generateSignature(orderId, amount));
      paymentUrl.searchParams.append('c', data.description || 'Payment');
      
      if (data.metadata?.success_url) {
        paymentUrl.searchParams.append('success_url', data.metadata.success_url);
      }
      if (data.metadata?.fail_url) {
        paymentUrl.searchParams.append('fail_url', data.metadata.fail_url);
      }

      return {
        success: false, // Pending until completed
        transactionId: orderId,
        gatewayTransactionId: orderId,
        status: 'pending',
        metadata: {
          order_id: orderId,
          payment_url: paymentUrl.toString(),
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
    // Enot requires manual refund processing
    return {
      success: false,
      refundId: '',
      gatewayRefundId: '',
      status: 'failed',
      message: 'Enot refunds must be processed manually',
    };
  }

  async createPaymentMethod(data: PaymentMethodData): Promise<string> {
    return `enot_method_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      // Verify signature
      if (signature) {
        const config = this.getConfig();
        const crypto = require('crypto');
        const data = `${config.shopId}:${payload.amount}:${config.secretKey2 || config.secretKey}:${payload.merchant_id}`;
        const computedSignature = crypto.createHash('md5').update(data).digest('hex');

        if (computedSignature !== signature) {
          throw new Error('Invalid webhook signature');
        }
      }

      const status = this.mapStatusToInternal(payload.status || 'success');
      
      return {
        eventType: status === 'completed' ? 'payment.completed' : 'payment.updated',
        transactionId: payload.merchant_id || payload.order_id,
        status,
        payload,
        timestamp: new Date(),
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
