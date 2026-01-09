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

export interface CryptomusConfig {
  merchantUuid: string;
  apiKey: string;
  mode?: 'test' | 'production';
}

interface CryptomusPaymentRequest {
  amount: string;
  currency: string;
  order_id: string;
  url_return?: string;
  url_callback?: string;
  is_payment_multiple?: boolean;
  lifetime?: number;
  to_currency?: string;
}

interface CryptomusPaymentResponse {
  state: number;
  result: {
    uuid: string;
    order_id: string;
    amount: string;
    payment_amount: string;
    payer_amount: string;
    discount_percent: string;
    discount: string;
    payer_currency: string;
    currency: string;
    comments: string;
    network: string;
    address: string;
    from: string;
    txid: string;
    payment_status: string;
    url: string;
    expired_at: number;
    status: string;
    is_final: boolean;
    created_at: string;
    updated_at: string;
  };
}

@Injectable()
export class CryptomusAdapter implements PaymentGatewayAdapter {
  private config: CryptomusConfig | null = null;
  private readonly baseUrl: string = 'https://api.cryptomus.com/v1';

  constructor(private readonly httpService: HttpService) {}

  configure(config: CryptomusConfig): void {
    this.config = config;
  }

  private getConfig(): CryptomusConfig {
    if (!this.config) {
      throw new Error('Cryptomus adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private generateSignature(data: string): string {
    const config = this.getConfig();
    const crypto = require('crypto');
    const md5Hash = crypto.createHash('md5').update(data).digest('base64');
    return crypto.createHash('md5').update(md5Hash + config.apiKey).digest('hex');
  }

  private getHeaders(data: any) {
    const config = this.getConfig();
    const dataString = JSON.stringify(data);
    const sign = this.generateSignature(dataString);

    return {
      'Content-Type': 'application/json',
      merchant: config.merchantUuid,
      sign,
    };
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      check: 'pending',
      paid: 'completed',
      paid_over: 'completed',
      fail: 'failed',
      wrong_amount: 'failed',
      cancel: 'failed',
      system_fail: 'failed',
      refund_process: 'pending',
      refund_fail: 'failed',
      refund_paid: 'refunded',
    };
    return statusMap[status] || status;
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const orderId = `order_${Date.now()}`;

      const requestData: CryptomusPaymentRequest = {
        amount: data.amount,
        currency: data.currency.toUpperCase(),
        order_id: orderId,
        url_return: data.metadata?.url_return,
        url_callback: data.metadata?.url_callback,
        is_payment_multiple: data.metadata?.is_payment_multiple || false,
        lifetime: data.metadata?.lifetime || 3600,
        to_currency: data.metadata?.to_currency,
      };

      const response = await firstValueFrom(
        this.httpService.post<CryptomusPaymentResponse>(
          `${this.baseUrl}/payment`,
          requestData,
          { headers: this.getHeaders(requestData) }
        )
      );

      const result = response.data.result;

      return {
        success: result.payment_status === 'paid',
        transactionId: result.uuid,
        gatewayTransactionId: result.uuid,
        status: this.mapStatusToInternal(result.payment_status),
        metadata: {
          uuid: result.uuid,
          order_id: result.order_id,
          address: result.address,
          amount: result.amount,
          payment_amount: result.payer_amount,
          payer_currency: result.payer_currency,
          url: result.url,
          expired_at: result.expired_at,
          network: result.network,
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
      const refundData = {
        address: data.metadata?.refund_address,
        is_subtract: data.metadata?.is_subtract || true,
        uuid: data.transactionId,
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/payment/refund`,
          refundData,
          { headers: this.getHeaders(refundData) }
        )
      );

      const result = response.data.result;

      return {
        success: result.status === 'refund_paid',
        refundId: result.uuid,
        gatewayRefundId: result.uuid,
        status: this.mapStatusToInternal(result.status),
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
    // Cryptomus uses static wallets for recurring payments
    return data.metadata?.wallet_address_uuid || `cryptomus_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      // Verify webhook signature
      if (signature) {
        const config = this.getConfig();
        const crypto = require('crypto');
        const dataString = JSON.stringify(payload);
        const computedSignature = this.generateSignature(dataString);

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
        transactionId: payload.uuid || payload.order_id,
        status,
        payload,
        timestamp: new Date(payload.updated_at || Date.now()),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended methods

  async fetchPayment(uuid: string): Promise<any> {
    try {
      const requestData = { uuid };

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/payment/info`,
          requestData,
          { headers: this.getHeaders(requestData) }
        )
      );

      return response.data.result;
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
      if (errorData.errors) {
        return JSON.stringify(errorData.errors);
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
