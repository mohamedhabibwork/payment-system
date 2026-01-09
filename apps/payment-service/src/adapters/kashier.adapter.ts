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

export interface KashierConfig {
  apiKey: string;
  merchantId: string;
  mode?: 'test' | 'live';
}

interface KashierPaymentRequest {
  merchant_id: string;
  amount: number;
  currency: string;
  order_id: string;
  hash: string;
  mode: string;
  payment_method?: string;
  customer_email?: string;
  customer_phone?: string;
  billing_data?: Record<string, any>;
  shipping_data?: Record<string, any>;
}

interface KashierPaymentResponse {
  response: {
    status: 'SUCCESS' | 'PENDING' | 'FAILURE';
    order_id: string;
    transaction_id: string;
    card_token?: string;
    redirect_url?: string;
  };
}

@Injectable()
export class KashierAdapter implements PaymentGatewayAdapter {
  private config: KashierConfig | null = null;
  private readonly baseUrl: string = 'https://api.kashier.io/api';

  constructor(private readonly httpService: HttpService) {}

  configure(config: KashierConfig): void {
    this.config = config;
  }

  private getConfig(): KashierConfig {
    if (!this.config) {
      throw new Error('Kashier adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getHeaders() {
    const config = this.getConfig();
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    };
  }

  private generateHash(orderId: string, amount: string, currency: string): string {
    const config = this.getConfig();
    const crypto = require('crypto');
    const data = `${config.merchantId}${orderId}${amount}${currency}${config.apiKey}`;
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  private convertAmount(amount: string): number {
    return Math.round(parseFloat(amount) * 100);
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      SUCCESS: 'completed',
      PENDING: 'pending',
      FAILURE: 'failed',
      AUTHORIZED: 'authorized',
      REFUNDED: 'refunded',
    };
    return statusMap[status] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const orderId = `order_${Date.now()}`;
      const amount = parseFloat(data.amount);
      
      const requestData: KashierPaymentRequest = {
        merchant_id: config.merchantId,
        amount: this.convertAmount(data.amount),
        currency: data.currency.toUpperCase(),
        order_id: orderId,
        hash: this.generateHash(orderId, data.amount, data.currency),
        mode: config.mode || 'test',
        payment_method: data.metadata?.payment_method || 'card',
        customer_email: data.metadata?.customer_email,
        customer_phone: data.metadata?.customer_phone,
        billing_data: data.metadata?.billing_data,
        shipping_data: data.metadata?.shipping_data,
      };

      const response = await firstValueFrom(
        this.httpService.post<KashierPaymentResponse>(
          `${this.baseUrl}/payment`,
          requestData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data.response;

      return {
        success: result.status === 'SUCCESS',
        transactionId: result.transaction_id,
        gatewayTransactionId: result.transaction_id,
        status: this.mapStatusToInternal(result.status),
        metadata: {
          order_id: result.order_id,
          card_token: result.card_token,
          redirect_url: result.redirect_url,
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
      const amount = this.convertAmount(data.amount);

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/refund`,
          {
            merchant_id: config.merchantId,
            transaction_id: data.transactionId,
            amount,
            reason: data.reason || 'Customer requested refund',
          },
          { headers: this.getHeaders() }
        )
      );

      const result = response.data.response;

      return {
        success: result.status === 'SUCCESS',
        refundId: result.refund_id || result.transaction_id,
        gatewayRefundId: result.refund_id || result.transaction_id,
        status: result.status === 'SUCCESS' ? 'completed' : 'failed',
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
    try {
      const config = this.getConfig();

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/tokenize`,
          {
            merchant_id: config.merchantId,
            customer_id: data.customerId,
            card_number: data.cardNumber,
            card_exp_month: data.cardExpMonth,
            card_exp_year: data.cardExpYear,
            card_cvv: data.cardCvv,
          },
          { headers: this.getHeaders() }
        )
      );

      return response.data.response.token || `kashier_token_${Date.now()}`;
    } catch (error: any) {
      throw new Error(`Failed to create payment method: ${this.extractErrorMessage(error)}`);
    }
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      // Verify HMAC signature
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

      const eventType = payload.event_type || 'payment.updated';
      const status = this.mapStatusToInternal(payload.status || payload.transaction_status);

      return {
        eventType,
        transactionId: payload.transaction_id || payload.order_id,
        status,
        payload,
        timestamp: new Date(payload.timestamp || Date.now()),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended methods for Kashier-specific features

  async capturePayment(transactionId: string, amount?: string): Promise<PaymentResult> {
    try {
      const config = this.getConfig();

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/capture`,
          {
            merchant_id: config.merchantId,
            transaction_id: transactionId,
            amount: amount ? this.convertAmount(amount) : undefined,
          },
          { headers: this.getHeaders() }
        )
      );

      const result = response.data.response;

      return {
        success: result.status === 'SUCCESS',
        transactionId: result.transaction_id,
        gatewayTransactionId: result.transaction_id,
        status: this.mapStatusToInternal(result.status),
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

  async voidPayment(transactionId: string): Promise<PaymentResult> {
    try {
      const config = this.getConfig();

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/void`,
          {
            merchant_id: config.merchantId,
            transaction_id: transactionId,
          },
          { headers: this.getHeaders() }
        )
      );

      const result = response.data.response;

      return {
        success: result.status === 'SUCCESS',
        transactionId: result.transaction_id,
        gatewayTransactionId: result.transaction_id,
        status: 'voided',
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

  async fetchPayment(transactionId: string): Promise<any> {
    try {
      const config = this.getConfig();

      const response = await firstValueFrom(
        this.httpService.get(
          `${this.baseUrl}/transaction/${transactionId}`,
          {
            headers: this.getHeaders(),
            params: { merchant_id: config.merchantId },
          }
        )
      );

      return response.data.response;
    } catch (error: any) {
      throw new Error(`Failed to fetch payment: ${this.extractErrorMessage(error)}`);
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
      if (errorData.response?.message) {
        return errorData.response.message;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
