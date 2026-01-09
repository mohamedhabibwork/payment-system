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

export interface TelrConfig {
  storeId: string;
  authKey: string;
  mode?: 'test' | 'production';
}

interface TelrCreateRequest {
  ivp_method: string;
  ivp_store: string;
  ivp_authkey: string;
  ivp_cart: string;
  ivp_test: string;
  ivp_amount: string;
  ivp_currency: string;
  ivp_desc: string;
  return_auth?: string;
  return_can?: string;
  return_decl?: string;
  bill_fname?: string;
  bill_sname?: string;
  bill_addr1?: string;
  bill_city?: string;
  bill_country?: string;
  bill_email?: string;
}

interface TelrPaymentResponse {
  method: string;
  trace: string;
  order: {
    ref: string;
    url: string;
    cartid: string;
    test: string;
    amount: string;
    currency: string;
    description: string;
  };
}

@Injectable()
export class TelrAdapter implements PaymentGatewayAdapter {
  private config: TelrConfig | null = null;
  private readonly baseUrl: string = 'https://secure.telr.com/gateway/order.json';

  constructor(private readonly httpService: HttpService) {}

  configure(config: TelrConfig): void {
    this.config = config;
  }

  private getConfig(): TelrConfig {
    if (!this.config) {
      throw new Error('Telr adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      pending: 'pending',
      paid: 'completed',
      authorised: 'authorized',
      cancelled: 'failed',
      declined: 'failed',
      voided: 'voided',
      refunded: 'refunded',
    };
    return statusMap[status] || status;
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const cartId = `cart_${Date.now()}`;

      const requestData: TelrCreateRequest = {
        ivp_method: 'create',
        ivp_store: config.storeId,
        ivp_authkey: config.authKey,
        ivp_cart: cartId,
        ivp_test: config.mode === 'test' ? '1' : '0',
        ivp_amount: parseFloat(data.amount).toFixed(2),
        ivp_currency: data.currency.toUpperCase(),
        ivp_desc: data.description || 'Payment',
        return_auth: data.metadata?.return_auth,
        return_can: data.metadata?.return_can,
        return_decl: data.metadata?.return_decl,
        bill_fname: data.metadata?.bill_fname,
        bill_sname: data.metadata?.bill_sname,
        bill_addr1: data.metadata?.bill_addr1,
        bill_city: data.metadata?.bill_city,
        bill_country: data.metadata?.bill_country,
        bill_email: data.metadata?.bill_email,
      };

      const response = await firstValueFrom(
        this.httpService.post<TelrPaymentResponse>(
          this.baseUrl,
          requestData,
          {
            headers: {
              'Content-Type': 'application/json',
            },
          }
        )
      );

      const result = response.data;

      return {
        success: false, // Pending until completed
        transactionId: result.order.ref,
        gatewayTransactionId: result.order.ref,
        status: 'pending',
        metadata: {
          order_ref: result.order.ref,
          payment_url: result.order.url,
          cart_id: result.order.cartid,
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

      const refundData = {
        ivp_method: 'refund',
        ivp_store: config.storeId,
        ivp_authkey: config.authKey,
        order_ref: data.transactionId,
        ivp_amount: parseFloat(data.amount).toFixed(2),
        ivp_currency: data.metadata?.currency || 'AED',
      };

      const response = await firstValueFrom(
        this.httpService.post(
          this.baseUrl,
          refundData,
          {
            headers: {
              'Content-Type': 'application/json',
            },
          }
        )
      );

      const result = response.data;

      return {
        success: result.trace === '0000',
        refundId: result.order?.ref || '',
        gatewayRefundId: result.order?.ref || '',
        status: result.trace === '0000' ? 'completed' : 'failed',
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
    // Telr uses transaction references for tokenization
    return `telr_token_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      const status = this.mapStatusToInternal(payload.status || 'pending');
      
      let eventType = 'payment.updated';
      if (status === 'completed') {
        eventType = 'payment.paid';
      } else if (status === 'authorized') {
        eventType = 'payment.authorized';
      } else if (status === 'failed') {
        eventType = 'payment.failed';
      }

      return {
        eventType,
        transactionId: payload.order_ref || payload.ref,
        status,
        payload,
        timestamp: new Date(),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended methods

  async fetchPayment(orderRef: string): Promise<any> {
    try {
      const config = this.getConfig();

      const checkData = {
        ivp_method: 'check',
        ivp_store: config.storeId,
        ivp_authkey: config.authKey,
        order_ref: orderRef,
      };

      const response = await firstValueFrom(
        this.httpService.post(
          this.baseUrl,
          checkData,
          {
            headers: {
              'Content-Type': 'application/json',
            },
          }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to fetch payment: ${this.extractErrorMessage(error)}`);
    }
  }

  async capturePayment(orderRef: string, amount?: string): Promise<PaymentResult> {
    try {
      const config = this.getConfig();

      const captureData = {
        ivp_method: 'capture',
        ivp_store: config.storeId,
        ivp_authkey: config.authKey,
        order_ref: orderRef,
        ivp_amount: amount ? parseFloat(amount).toFixed(2) : undefined,
      };

      const response = await firstValueFrom(
        this.httpService.post(
          this.baseUrl,
          captureData,
          {
            headers: {
              'Content-Type': 'application/json',
            },
          }
        )
      );

      const result = response.data;

      return {
        success: result.trace === '0000',
        transactionId: result.order?.ref || orderRef,
        gatewayTransactionId: result.order?.ref || orderRef,
        status: result.trace === '0000' ? 'completed' : 'failed',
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

  async voidPayment(orderRef: string): Promise<PaymentResult> {
    try {
      const config = this.getConfig();

      const voidData = {
        ivp_method: 'void',
        ivp_store: config.storeId,
        ivp_authkey: config.authKey,
        order_ref: orderRef,
      };

      const response = await firstValueFrom(
        this.httpService.post(
          this.baseUrl,
          voidData,
          {
            headers: {
              'Content-Type': 'application/json',
            },
          }
        )
      );

      const result = response.data;

      return {
        success: result.trace === '0000',
        transactionId: result.order?.ref || orderRef,
        gatewayTransactionId: result.order?.ref || orderRef,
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

  private extractErrorMessage(error: any): string {
    if (error.response?.data) {
      const errorData = error.response.data;
      if (errorData.error) {
        return errorData.error.message || errorData.error;
      }
      if (errorData.message) {
        return errorData.message;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
