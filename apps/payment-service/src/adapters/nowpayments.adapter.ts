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

export interface NowPaymentsConfig {
  apiKey: string;
  ipnSecret?: string;
  mode?: 'sandbox' | 'production';
}

interface NowPaymentsCreateRequest {
  price_amount: number;
  price_currency: string;
  pay_currency?: string;
  ipn_callback_url?: string;
  order_id?: string;
  order_description?: string;
  success_url?: string;
  cancel_url?: string;
  partially_paid_url?: string;
  payout_currency?: string;
}

interface NowPaymentsPaymentResponse {
  payment_id: string;
  payment_status: string;
  pay_address: string;
  price_amount: number;
  price_currency: string;
  pay_amount: number;
  actually_paid: number;
  pay_currency: string;
  order_id: string;
  order_description: string;
  purchase_id: string;
  created_at: string;
  updated_at: string;
  payment_url?: string;
  invoice_url?: string;
}

@Injectable()
export class NowPaymentsAdapter implements PaymentGatewayAdapter {
  private config: NowPaymentsConfig | null = null;
  private readonly sandboxUrl: string = 'https://api-sandbox.nowpayments.io/v1';
  private readonly productionUrl: string = 'https://api.nowpayments.io/v1';

  constructor(private readonly httpService: HttpService) {}

  configure(config: NowPaymentsConfig): void {
    this.config = config;
  }

  private getConfig(): NowPaymentsConfig {
    if (!this.config) {
      throw new Error('NowPayments adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getBaseUrl(): string {
    const config = this.getConfig();
    return config.mode === 'production' ? this.productionUrl : this.sandboxUrl;
  }

  private getHeaders() {
    const config = this.getConfig();
    return {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
    };
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      waiting: 'pending',
      confirming: 'pending',
      confirmed: 'completed',
      sending: 'pending',
      partially_paid: 'pending',
      finished: 'completed',
      failed: 'failed',
      refunded: 'refunded',
      expired: 'failed',
    };
    return statusMap[status] || status;
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const baseUrl = this.getBaseUrl();

      const requestData: NowPaymentsCreateRequest = {
        price_amount: parseFloat(data.amount),
        price_currency: data.currency.toUpperCase(),
        pay_currency: data.metadata?.pay_currency, // e.g., 'btc', 'eth', 'ltc'
        ipn_callback_url: data.metadata?.ipn_callback_url,
        order_id: data.metadata?.order_id,
        order_description: data.description,
        success_url: data.metadata?.success_url,
        cancel_url: data.metadata?.cancel_url,
        partially_paid_url: data.metadata?.partially_paid_url,
        payout_currency: data.metadata?.payout_currency,
      };

      const response = await firstValueFrom(
        this.httpService.post<NowPaymentsPaymentResponse>(
          `${baseUrl}/payment`,
          requestData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.payment_status === 'finished' || result.payment_status === 'confirmed',
        transactionId: result.payment_id,
        gatewayTransactionId: result.payment_id,
        status: this.mapStatusToInternal(result.payment_status),
        metadata: {
          payment_id: result.payment_id,
          pay_address: result.pay_address,
          pay_amount: result.pay_amount,
          pay_currency: result.pay_currency,
          payment_url: result.payment_url,
          invoice_url: result.invoice_url,
          purchase_id: result.purchase_id,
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

      // NowPayments uses payouts for refunds
      const refundData = {
        withdrawals: [
          {
            address: data.metadata?.refund_address,
            currency: data.metadata?.currency || 'btc',
            amount: parseFloat(data.amount),
            ipn_callback_url: data.metadata?.ipn_callback_url,
          },
        ],
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/payout`,
          refundData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.id ? true : false,
        refundId: result.id || '',
        gatewayRefundId: result.id || '',
        status: result.id ? 'pending' : 'failed',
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
    // NowPayments uses cryptocurrency addresses, no traditional payment methods
    return data.metadata?.crypto_address || `nowpayments_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      // Verify IPN signature if provided
      if (signature) {
        const config = this.getConfig();
        if (config.ipnSecret) {
          const crypto = require('crypto');
          const hmac = crypto.createHmac('sha512', config.ipnSecret);
          hmac.update(JSON.stringify(payload));
          const computedSignature = hmac.digest('hex');

          if (computedSignature !== signature) {
            throw new Error('Invalid IPN signature');
          }
        }
      }

      const status = this.mapStatusToInternal(payload.payment_status);
      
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
        transactionId: payload.payment_id,
        status,
        payload,
        timestamp: new Date(payload.updated_at || Date.now()),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended methods

  async fetchPayment(paymentId: string): Promise<NowPaymentsPaymentResponse> {
    try {
      const baseUrl = this.getBaseUrl();

      const response = await firstValueFrom(
        this.httpService.get<NowPaymentsPaymentResponse>(
          `${baseUrl}/payment/${paymentId}`,
          { headers: this.getHeaders() }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to fetch payment: ${this.extractErrorMessage(error)}`);
    }
  }

  async getAvailableCurrencies(): Promise<string[]> {
    try {
      const baseUrl = this.getBaseUrl();

      const response = await firstValueFrom(
        this.httpService.get<{ currencies: string[] }>(
          `${baseUrl}/currencies`,
          { headers: this.getHeaders() }
        )
      );

      return response.data.currencies;
    } catch (error: any) {
      throw new Error(`Failed to fetch currencies: ${this.extractErrorMessage(error)}`);
    }
  }

  async getEstimatedPrice(amount: string, fromCurrency: string, toCurrency: string): Promise<any> {
    try {
      const baseUrl = this.getBaseUrl();

      const response = await firstValueFrom(
        this.httpService.get(
          `${baseUrl}/estimate`,
          {
            headers: this.getHeaders(),
            params: {
              amount,
              currency_from: fromCurrency,
              currency_to: toCurrency,
            },
          }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to get estimate: ${this.extractErrorMessage(error)}`);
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
