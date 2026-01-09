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

export interface NowPaymentsInvoiceConfig {
  apiKey: string;
  ipnSecret?: string;
  mode?: 'sandbox' | 'production';
}

interface NowPaymentsInvoiceRequest {
  price_amount: number;
  price_currency: string;
  pay_currency?: string;
  ipn_callback_url?: string;
  order_id?: string;
  order_description?: string;
  success_url?: string;
  cancel_url?: string;
}

interface NowPaymentsInvoiceResponse {
  id: string;
  token_id: string;
  order_id: string;
  order_description: string;
  price_amount: string;
  price_currency: string;
  pay_currency: string;
  ipn_callback_url: string;
  invoice_url: string;
  success_url: string;
  cancel_url: string;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class NowPaymentsInvoiceAdapter implements PaymentGatewayAdapter {
  private config: NowPaymentsInvoiceConfig | null = null;
  private readonly sandboxUrl: string = 'https://api-sandbox.nowpayments.io/v1';
  private readonly productionUrl: string = 'https://api.nowpayments.io/v1';

  constructor(private readonly httpService: HttpService) {}

  configure(config: NowPaymentsInvoiceConfig): void {
    this.config = config;
  }

  private getConfig(): NowPaymentsInvoiceConfig {
    if (!this.config) {
      throw new Error('NowPayments Invoice adapter not configured. Call configure() first.');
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

      const requestData: NowPaymentsInvoiceRequest = {
        price_amount: parseFloat(data.amount),
        price_currency: data.currency.toUpperCase(),
        pay_currency: data.metadata?.pay_currency,
        ipn_callback_url: data.metadata?.ipn_callback_url,
        order_id: data.metadata?.order_id,
        order_description: data.description,
        success_url: data.metadata?.success_url,
        cancel_url: data.metadata?.cancel_url,
      };

      const response = await firstValueFrom(
        this.httpService.post<NowPaymentsInvoiceResponse>(
          `${baseUrl}/invoice`,
          requestData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: false, // Pending until paid
        transactionId: result.id,
        gatewayTransactionId: result.id,
        status: 'pending',
        metadata: {
          invoice_id: result.id,
          token_id: result.token_id,
          invoice_url: result.invoice_url,
          pay_currency: result.pay_currency,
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
    // NowPayments Invoice uses payouts for refunds (same as regular NowPayments)
    return {
      success: false,
      refundId: '',
      gatewayRefundId: '',
      status: 'failed',
      message: 'Use NowPayments payout API for refunds',
    };
  }

  async createPaymentMethod(data: PaymentMethodData): Promise<string> {
    return data.metadata?.crypto_address || `nowpayments_invoice_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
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
      
      let eventType = 'invoice.updated';
      if (status === 'completed') {
        eventType = 'invoice.paid';
      } else if (status === 'failed') {
        eventType = 'invoice.failed';
      }

      return {
        eventType,
        transactionId: payload.invoice_id || payload.id,
        status,
        payload,
        timestamp: new Date(payload.updated_at || Date.now()),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended methods

  async fetchInvoice(invoiceId: string): Promise<any> {
    try {
      const baseUrl = this.getBaseUrl();

      const response = await firstValueFrom(
        this.httpService.get(
          `${baseUrl}/invoice/${invoiceId}`,
          { headers: this.getHeaders() }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to fetch invoice: ${this.extractErrorMessage(error)}`);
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
