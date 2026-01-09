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

export interface PayeerConfig {
  merchantId: string;
  secretKey: string;
  apiId?: string;
  apiPassword?: string;
  mode?: 'test' | 'production';
}

@Injectable()
export class PayeerAdapter implements PaymentGatewayAdapter {
  private config: PayeerConfig | null = null;
  private readonly paymentUrl: string = 'https://payeer.com/merchant';

  constructor(private readonly httpService: HttpService) {}

  configure(config: PayeerConfig): void {
    this.config = config;
  }

  private getConfig(): PayeerConfig {
    if (!this.config) {
      throw new Error('Payeer adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private generateSignature(orderId: string, amount: string, currency: string, description: string): string {
    const config = this.getConfig();
    const crypto = require('crypto');
    const data = `${config.merchantId}:${orderId}:${amount}:${currency}:${description}:${config.secretKey}`;
    return crypto.createHash('sha256').update(data).digest('hex').toUpperCase();
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      success: 'completed',
      pending: 'pending',
      failed: 'failed',
      cancelled: 'failed',
    };
    return statusMap[status.toLowerCase()] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const orderId = `order_${Date.now()}`;
      const amount = parseFloat(data.amount).toFixed(2);
      const currency = data.currency.toUpperCase();
      const description = data.description || 'Payment';

      // Payeer uses form-based payment
      const paymentParams = new URLSearchParams({
        m_shop: config.merchantId,
        m_orderid: orderId,
        m_amount: amount,
        m_curr: currency,
        m_desc: Buffer.from(description).toString('base64'),
        m_sign: this.generateSignature(orderId, amount, currency, description),
      });

      if (data.metadata?.success_url) {
        paymentParams.append('m_success_url', data.metadata.success_url);
      }
      if (data.metadata?.fail_url) {
        paymentParams.append('m_fail_url', data.metadata.fail_url);
      }
      if (data.metadata?.status_url) {
        paymentParams.append('m_status_url', data.metadata.status_url);
      }

      return {
        success: false, // Pending until completed
        transactionId: orderId,
        gatewayTransactionId: orderId,
        status: 'pending',
        metadata: {
          order_id: orderId,
          payment_url: `${this.paymentUrl}?${paymentParams.toString()}`,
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
    // Payeer refunds require manual processing or API integration
    return {
      success: false,
      refundId: '',
      gatewayRefundId: '',
      status: 'failed',
      message: 'Payeer refunds must be processed manually or via separate API',
    };
  }

  async createPaymentMethod(data: PaymentMethodData): Promise<string> {
    return data.metadata?.payeer_account || `payeer_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      // Verify signature (m_sign parameter)
      if (payload.m_sign) {
        const config = this.getConfig();
        const crypto = require('crypto');
        const dataString = `${payload.m_operation_id}:${payload.m_operation_ps}:${payload.m_operation_date}:${payload.m_operation_pay_date}:${payload.m_shop}:${payload.m_orderid}:${payload.m_amount}:${payload.m_curr}:${payload.m_desc}:${payload.m_status}:${config.secretKey}`;
        const computedSign = crypto.createHash('sha256').update(dataString).digest('hex').toUpperCase();

        if (computedSign !== payload.m_sign) {
          throw new Error('Invalid webhook signature');
        }
      }

      const status = payload.m_status === 'success' ? 'completed' : 'failed';

      return {
        eventType: status === 'completed' ? 'payment.completed' : 'payment.failed',
        transactionId: payload.m_orderid,
        status,
        payload,
        timestamp: new Date(payload.m_operation_date),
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
