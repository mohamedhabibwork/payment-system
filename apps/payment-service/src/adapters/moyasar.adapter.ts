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

export interface MoyasarConfig {
  apiKey: string;
  publishableKey: string;
  mode?: 'live' | 'test';
}

// Payment Source Types
interface MoyasarCreditCardSource {
  type: 'creditcard';
  name: string;
  number: string;
  month: number;
  year: number;
  cvc: string;
  statement_descriptor?: string;
  '3ds'?: boolean;
  manual?: boolean;
  save_card?: boolean;
}

interface MoyasarTokenSource {
  type: 'token';
  token: string;
  cvc?: string;
  statement_descriptor?: string;
  '3ds'?: boolean;
  manual?: boolean;
}

interface MoyasarApplePaySource {
  type: 'applepay';
  token: string;
  manual?: boolean;
  save_card?: boolean;
  statement_descriptor?: string;
}

interface MoyasarSamsungPaySource {
  type: 'samsungpay';
  token: string;
  manual?: boolean;
  save_card?: boolean;
  statement_descriptor?: string;
}

interface MoyasarStcPaySource {
  type: 'stcpay';
  mobile: string;
  cashier?: string;
  branch?: string;
}

type MoyasarPaymentSource =
  | MoyasarCreditCardSource
  | MoyasarTokenSource
  | MoyasarApplePaySource
  | MoyasarSamsungPaySource
  | MoyasarStcPaySource;

// Payment Request/Response Types
interface MoyasarPaymentRequest {
  given_id?: string;
  amount: number;
  currency: string;
  description?: string;
  callback_url?: string;
  source: MoyasarPaymentSource;
  metadata?: Record<string, any>;
  apply_coupon?: boolean;
}

interface MoyasarPaymentResponse {
  id: string;
  status: 'initiated' | 'paid' | 'authorized' | 'failed' | 'refunded' | 'captured' | 'voided' | 'verified';
  amount: number;
  fee: number;
  currency: string;
  refunded: number;
  refunded_at?: string;
  captured: number;
  captured_at?: string;
  voided_at?: string;
  description?: string;
  amount_format: string;
  fee_format: string;
  refunded_format: string;
  captured_format: string;
  invoice_id?: string;
  ip: string;
  callback_url?: string;
  created_at: string;
  updated_at: string;
  metadata?: Record<string, any>;
  source: any;
}

// Invoice Request/Response Types
interface MoyasarInvoiceRequest {
  amount: number;
  currency: string;
  description: string;
  callback_url?: string;
  success_url?: string;
  back_url?: string;
  expired_at?: string;
  metadata?: Record<string, any>;
}

interface MoyasarInvoiceResponse {
  id: string;
  status: 'initiated' | 'paid' | 'failed' | 'refunded' | 'canceled' | 'on_hold' | 'expired' | 'voided';
  amount: number;
  currency: string;
  description: string;
  logo_url?: string;
  amount_format: string;
  url: string;
  callback_url?: string;
  expired_at?: string;
  created_at: string;
  updated_at: string;
  back_url?: string;
  success_url?: string;
  payments: MoyasarPaymentResponse[];
  metadata?: Record<string, any>;
}

interface MoyasarBulkInvoiceRequest {
  invoices: MoyasarInvoiceRequest[];
}

interface MoyasarBulkInvoiceResponse {
  invoices: MoyasarInvoiceResponse[];
}

@Injectable()
export class MoyasarAdapter implements PaymentGatewayAdapter {
  private config: MoyasarConfig | null = null;
  private readonly baseUrl: string = 'https://api.moyasar.com/v1';

  constructor(private readonly httpService: HttpService) {}

  configure(config: MoyasarConfig): void {
    this.config = config;
  }

  private getConfig(): MoyasarConfig {
    if (!this.config) {
      throw new Error('Moyasar adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getAuthHeader(): string {
    const config = this.getConfig();
    const auth = Buffer.from(`${config.apiKey}:`).toString('base64');
    return `Basic ${auth}`;
  }

  private getHeaders() {
    return {
      Authorization: this.getAuthHeader(),
      'Content-Type': 'application/json',
    };
  }

  private convertAmount(amount: string, currency: string): number {
    const numAmount = parseFloat(amount);
    // Moyasar expects amounts in smallest currency unit
    // For most currencies (SAR, KWD, etc.), multiply by 100
    // For currencies with 3 decimal places like KWD, multiply by 1000
    const multiplier = currency.toUpperCase() === 'KWD' ? 1000 : 100;
    return Math.round(numAmount * multiplier);
  }

  private convertAmountFromSmallest(amount: number, currency: string): string {
    const divisor = currency.toUpperCase() === 'KWD' ? 1000 : 100;
    return (amount / divisor).toFixed(2);
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      initiated: 'pending',
      paid: 'completed',
      authorized: 'authorized',
      failed: 'failed',
      refunded: 'refunded',
      captured: 'completed',
      voided: 'voided',
      verified: 'completed',
    };
    return statusMap[status] || status;
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      // Build payment source based on metadata
      const source = this.buildPaymentSource(data);

      const requestData: MoyasarPaymentRequest = {
        amount: this.convertAmount(data.amount, data.currency),
        currency: data.currency.toUpperCase(),
        description: data.description,
        source,
        metadata: data.metadata,
      };

      // Add callback_url if provided in metadata
      if (data.metadata?.callback_url) {
        requestData.callback_url = data.metadata.callback_url;
      }

      const response = await firstValueFrom(
        this.httpService.post<MoyasarPaymentResponse>(
          `${this.baseUrl}/payments`,
          requestData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'paid' || result.status === 'authorized',
        transactionId: result.id,
        gatewayTransactionId: result.id,
        status: this.mapStatusToInternal(result.status),
        metadata: {
          moyasar_status: result.status,
          fee: result.fee,
          transaction_url: result.source?.transaction_url,
          reference_number: result.source?.reference_number,
          authorization_code: result.source?.authorization_code,
          token: result.source?.token,
          source_type: result.source?.type,
        },
      };
    } catch (error: any) {
      const errorMessage = this.extractErrorMessage(error);
      return {
        success: false,
        transactionId: '',
        gatewayTransactionId: '',
        status: 'failed',
        message: errorMessage,
      };
    }
  }

  async refundPayment(data: RefundRequest): Promise<RefundResult> {
    try {
      // First, fetch the payment to get currency
      const payment = await this.fetchPayment(data.transactionId);
      
      const requestData: any = {
        amount: this.convertAmount(data.amount, payment.currency || 'SAR'),
      };

      const response = await firstValueFrom(
        this.httpService.post<MoyasarPaymentResponse>(
          `${this.baseUrl}/payments/${data.transactionId}/refund`,
          requestData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'refunded',
        refundId: result.id,
        gatewayRefundId: result.id,
        status: result.status === 'refunded' ? 'completed' : 'failed',
      };
    } catch (error: any) {
      const errorMessage = this.extractErrorMessage(error);
      return {
        success: false,
        refundId: '',
        gatewayRefundId: '',
        status: 'failed',
        message: errorMessage,
      };
    }
  }

  async createPaymentMethod(data: PaymentMethodData): Promise<string> {
    // Moyasar handles payment methods through tokenization during payment creation
    // The token is returned in the payment response when save_card is true
    // This method returns a placeholder token
    return `moyasar_method_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      // Moyasar sends the full payment or invoice object
      // Determine event type based on object structure
      let eventType = 'unknown';
      let transactionId = '';
      let status = '';

      if (payload.status) {
        // Payment object
        transactionId = payload.id;
        status = this.mapStatusToInternal(payload.status);

        switch (payload.status) {
          case 'paid':
            eventType = 'payment.paid';
            break;
          case 'failed':
            eventType = 'payment.failed';
            break;
          case 'authorized':
            eventType = 'payment.authorized';
            break;
          case 'captured':
            eventType = 'payment.captured';
            break;
          case 'refunded':
            eventType = 'payment.refunded';
            break;
          case 'voided':
            eventType = 'payment.voided';
            break;
          default:
            eventType = 'payment.updated';
        }
      } else if (payload.url) {
        // Invoice object
        transactionId = payload.id;
        status = this.mapStatusToInternal(payload.status);

        switch (payload.status) {
          case 'paid':
            eventType = 'invoice.paid';
            break;
          case 'expired':
            eventType = 'invoice.expired';
            break;
          case 'canceled':
            eventType = 'invoice.canceled';
            break;
          default:
            eventType = 'invoice.updated';
        }
      }

      return {
        eventType,
        transactionId,
        status,
        payload,
        timestamp: new Date(payload.updated_at || payload.created_at),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended Moyasar-specific methods

  async capturePayment(paymentId: string, amount?: string): Promise<PaymentResult> {
    try {
      const requestData: any = {};
      
      if (amount) {
        // Fetch payment to get currency
        const payment = await this.fetchPayment(paymentId);
        requestData.amount = this.convertAmount(amount, payment.currency || 'SAR');
      }

      const response = await firstValueFrom(
        this.httpService.post<MoyasarPaymentResponse>(
          `${this.baseUrl}/payments/${paymentId}/capture`,
          requestData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'captured',
        transactionId: result.id,
        gatewayTransactionId: result.id,
        status: this.mapStatusToInternal(result.status),
        metadata: {
          moyasar_status: result.status,
          captured_amount: result.captured,
          captured_at: result.captured_at,
        },
      };
    } catch (error: any) {
      const errorMessage = this.extractErrorMessage(error);
      return {
        success: false,
        transactionId: '',
        gatewayTransactionId: '',
        status: 'failed',
        message: errorMessage,
      };
    }
  }

  async voidPayment(paymentId: string): Promise<PaymentResult> {
    try {
      const response = await firstValueFrom(
        this.httpService.post<MoyasarPaymentResponse>(
          `${this.baseUrl}/payments/${paymentId}/void`,
          {},
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'voided',
        transactionId: result.id,
        gatewayTransactionId: result.id,
        status: this.mapStatusToInternal(result.status),
        metadata: {
          moyasar_status: result.status,
          voided_at: result.voided_at,
        },
      };
    } catch (error: any) {
      const errorMessage = this.extractErrorMessage(error);
      return {
        success: false,
        transactionId: '',
        gatewayTransactionId: '',
        status: 'failed',
        message: errorMessage,
      };
    }
  }

  async fetchPayment(paymentId: string): Promise<MoyasarPaymentResponse> {
    try {
      const response = await firstValueFrom(
        this.httpService.get<MoyasarPaymentResponse>(
          `${this.baseUrl}/payments/${paymentId}`,
          { headers: this.getHeaders() }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to fetch payment: ${this.extractErrorMessage(error)}`);
    }
  }

  async updatePayment(paymentId: string, data: { description?: string; metadata?: Record<string, any> }): Promise<MoyasarPaymentResponse> {
    try {
      const response = await firstValueFrom(
        this.httpService.put<MoyasarPaymentResponse>(
          `${this.baseUrl}/payments/${paymentId}`,
          data,
          { headers: this.getHeaders() }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to update payment: ${this.extractErrorMessage(error)}`);
    }
  }

  async createInvoice(data: {
    amount: string;
    currency: string;
    description: string;
    callback_url?: string;
    success_url?: string;
    back_url?: string;
    expired_at?: string;
    metadata?: Record<string, any>;
  }): Promise<MoyasarInvoiceResponse> {
    try {
      const requestData: MoyasarInvoiceRequest = {
        amount: this.convertAmount(data.amount, data.currency),
        currency: data.currency.toUpperCase(),
        description: data.description,
        callback_url: data.callback_url,
        success_url: data.success_url,
        back_url: data.back_url,
        expired_at: data.expired_at,
        metadata: data.metadata,
      };

      const response = await firstValueFrom(
        this.httpService.post<MoyasarInvoiceResponse>(
          `${this.baseUrl}/invoices`,
          requestData,
          { headers: this.getHeaders() }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to create invoice: ${this.extractErrorMessage(error)}`);
    }
  }

  async bulkCreateInvoices(invoices: Array<{
    amount: string;
    currency: string;
    description: string;
    callback_url?: string;
    success_url?: string;
    back_url?: string;
    expired_at?: string;
    metadata?: Record<string, any>;
  }>): Promise<MoyasarBulkInvoiceResponse> {
    try {
      const requestData: MoyasarBulkInvoiceRequest = {
        invoices: invoices.map(inv => ({
          amount: this.convertAmount(inv.amount, inv.currency),
          currency: inv.currency.toUpperCase(),
          description: inv.description,
          callback_url: inv.callback_url,
          success_url: inv.success_url,
          back_url: inv.back_url,
          expired_at: inv.expired_at,
          metadata: inv.metadata,
        })),
      };

      const response = await firstValueFrom(
        this.httpService.post<MoyasarBulkInvoiceResponse>(
          `${this.baseUrl}/invoices/bulk`,
          requestData,
          { headers: this.getHeaders() }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to create bulk invoices: ${this.extractErrorMessage(error)}`);
    }
  }

  async fetchInvoice(invoiceId: string): Promise<MoyasarInvoiceResponse> {
    try {
      const response = await firstValueFrom(
        this.httpService.get<MoyasarInvoiceResponse>(
          `${this.baseUrl}/invoices/${invoiceId}`,
          { headers: this.getHeaders() }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to fetch invoice: ${this.extractErrorMessage(error)}`);
    }
  }

  async updateInvoice(invoiceId: string, data: { metadata?: Record<string, any> }): Promise<MoyasarInvoiceResponse> {
    try {
      const response = await firstValueFrom(
        this.httpService.put<MoyasarInvoiceResponse>(
          `${this.baseUrl}/invoices/${invoiceId}`,
          data,
          { headers: this.getHeaders() }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to update invoice: ${this.extractErrorMessage(error)}`);
    }
  }

  async cancelInvoice(invoiceId: string): Promise<MoyasarInvoiceResponse> {
    try {
      const response = await firstValueFrom(
        this.httpService.put<MoyasarInvoiceResponse>(
          `${this.baseUrl}/invoices/${invoiceId}/cancel`,
          {},
          { headers: this.getHeaders() }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to cancel invoice: ${this.extractErrorMessage(error)}`);
    }
  }

  // Helper methods

  private buildPaymentSource(data: PaymentRequest): MoyasarPaymentSource {
    const metadata = data.metadata || {};
    const sourceType = metadata.source_type || 'creditcard';

    switch (sourceType) {
      case 'creditcard':
        return {
          type: 'creditcard',
          name: metadata.card_holder_name || 'Card Holder',
          number: metadata.card_number || '',
          month: parseInt(metadata.card_exp_month || '1'),
          year: parseInt(metadata.card_exp_year || '2025'),
          cvc: metadata.card_cvc || '',
          statement_descriptor: metadata.statement_descriptor,
          '3ds': metadata.enable_3ds !== false, // Default to true
          manual: metadata.manual_authorization || false,
          save_card: metadata.save_card || false,
        };

      case 'token':
        return {
          type: 'token',
          token: metadata.payment_token || data.paymentMethodId || '',
          cvc: metadata.card_cvc,
          statement_descriptor: metadata.statement_descriptor,
          '3ds': metadata.enable_3ds,
          manual: metadata.manual_authorization || false,
        };

      case 'applepay':
        return {
          type: 'applepay',
          token: metadata.apple_pay_token || data.paymentMethodId || '',
          manual: metadata.manual_authorization || false,
          save_card: metadata.save_card || false,
          statement_descriptor: metadata.statement_descriptor,
        };

      case 'samsungpay':
        return {
          type: 'samsungpay',
          token: metadata.samsung_pay_token || data.paymentMethodId || '',
          manual: metadata.manual_authorization || false,
          save_card: metadata.save_card || false,
          statement_descriptor: metadata.statement_descriptor,
        };

      case 'stcpay':
        return {
          type: 'stcpay',
          mobile: metadata.stc_mobile || '',
          cashier: metadata.stc_cashier,
          branch: metadata.stc_branch,
        };

      default:
        throw new Error(`Unsupported payment source type: ${sourceType}`);
    }
  }

  private extractErrorMessage(error: any): string {
    if (error.response?.data) {
      const errorData = error.response.data;
      if (errorData.message) {
        return errorData.message;
      }
      if (errorData.errors) {
        const firstError = Object.values(errorData.errors)[0];
        if (Array.isArray(firstError) && firstError.length > 0) {
          return firstError[0];
        }
      }
      if (errorData.type) {
        return `${errorData.type}: ${JSON.stringify(errorData.errors || {})}`;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
