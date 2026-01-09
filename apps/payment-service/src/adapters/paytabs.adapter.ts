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

export interface PaytabsConfig {
  profileId: string;
  serverKey: string;
  mode?: 'test' | 'live';
  region?: 'global' | 'uae' | 'saudi' | 'egypt' | 'oman' | 'jordan';
}

interface PaytabsPaymentRequest {
  profile_id: number;
  tran_type: string;
  tran_class: string;
  cart_id: string;
  cart_currency: string;
  cart_amount: number;
  cart_description: string;
  paypage_lang?: string;
  customer_details: {
    name: string;
    email: string;
    phone: string;
    street1: string;
    city: string;
    state: string;
    country: string;
    zip: string;
    ip?: string;
  };
  shipping_details?: Record<string, any>;
  callback?: string;
  return?: string;
  hide_shipping?: boolean;
  framed?: boolean;
  tokenise?: number;
  token?: string;
}

interface PaytabsPaymentResponse {
  tran_ref: string;
  tran_type: string;
  cart_id: string;
  cart_description: string;
  cart_currency: string;
  cart_amount: string;
  customer_details: Record<string, any>;
  payment_result: {
    response_status: string;
    response_code: string;
    response_message: string;
    transaction_time: string;
  };
  payment_info?: {
    payment_method?: string;
    card_type?: string;
    card_scheme?: string;
  };
  redirect_url?: string;
  token?: string;
}

@Injectable()
export class PaytabsAdapter implements PaymentGatewayAdapter {
  private config: PaytabsConfig | null = null;
  private readonly baseUrls: Record<string, string> = {
    global: 'https://secure.paytabs.com',
    uae: 'https://secure-uae.paytabs.com',
    saudi: 'https://secure-sa.paytabs.com',
    egypt: 'https://secure-egypt.paytabs.com',
    oman: 'https://secure-oman.paytabs.com',
    jordan: 'https://secure-jordan.paytabs.com',
  };

  constructor(private readonly httpService: HttpService) {}

  configure(config: PaytabsConfig): void {
    this.config = config;
  }

  private getConfig(): PaytabsConfig {
    if (!this.config) {
      throw new Error('Paytabs adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getBaseUrl(): string {
    const config = this.getConfig();
    return this.baseUrls[config.region || 'saudi'];
  }

  private getHeaders() {
    const config = this.getConfig();
    return {
      'Content-Type': 'application/json',
      Authorization: config.serverKey,
    };
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      A: 'completed', // Authorized
      H: 'pending', // Hold
      P: 'pending', // Pending
      V: 'voided',
      E: 'failed',
      D: 'failed', // Declined
    };
    return statusMap[status] || 'failed';
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const baseUrl = this.getBaseUrl();
      const cartId = `cart_${Date.now()}`;

      const requestData: PaytabsPaymentRequest = {
        profile_id: parseInt(config.profileId),
        tran_type: data.metadata?.manual_authorization ? 'auth' : 'sale',
        tran_class: 'ecom',
        cart_id: cartId,
        cart_currency: data.currency.toUpperCase(),
        cart_amount: parseFloat(data.amount),
        cart_description: data.description || 'Payment',
        paypage_lang: data.metadata?.language || 'en',
        customer_details: {
          name: data.metadata?.customer_name || 'Customer',
          email: data.metadata?.customer_email || '[email protected]',
          phone: data.metadata?.customer_phone || '+966500000000',
          street1: data.metadata?.customer_street || 'Street',
          city: data.metadata?.customer_city || 'City',
          state: data.metadata?.customer_state || 'State',
          country: data.metadata?.customer_country || 'SA',
          zip: data.metadata?.customer_zip || '00000',
          ip: data.metadata?.customer_ip,
        },
        callback: data.metadata?.callback_url,
        return: data.metadata?.return_url,
        hide_shipping: data.metadata?.hide_shipping !== false,
        framed: data.metadata?.framed || false,
        tokenise: data.metadata?.tokenise ? 2 : undefined,
        token: data.paymentMethodId,
      };

      const response = await firstValueFrom(
        this.httpService.post<PaytabsPaymentResponse>(
          `${baseUrl}/payment/request`,
          requestData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;
      const status = this.mapStatusToInternal(result.payment_result.response_status);

      return {
        success: status === 'completed',
        transactionId: result.tran_ref,
        gatewayTransactionId: result.tran_ref,
        status,
        metadata: {
          tran_ref: result.tran_ref,
          cart_id: result.cart_id,
          payment_method: result.payment_info?.payment_method,
          card_type: result.payment_info?.card_type,
          card_scheme: result.payment_info?.card_scheme,
          response_code: result.payment_result.response_code,
          response_message: result.payment_result.response_message,
          redirect_url: result.redirect_url,
          token: result.token,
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
      const baseUrl = this.getBaseUrl();

      const refundData = {
        profile_id: parseInt(config.profileId),
        tran_type: 'refund',
        tran_class: 'ecom',
        tran_ref: data.transactionId,
        cart_id: `refund_${Date.now()}`,
        cart_currency: data.metadata?.currency || 'SAR',
        cart_amount: parseFloat(data.amount),
        cart_description: data.reason || 'Refund',
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/payment/request`,
          refundData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;
      const status = this.mapStatusToInternal(result.payment_result.response_status);

      return {
        success: status === 'completed',
        refundId: result.tran_ref,
        gatewayRefundId: result.tran_ref,
        status: status === 'completed' ? 'completed' : 'failed',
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
      const baseUrl = this.getBaseUrl();

      const tokenData = {
        profile_id: parseInt(config.profileId),
        card_number: data.cardNumber,
        card_expiry_month: data.cardExpMonth,
        card_expiry_year: data.cardExpYear,
        card_cvv: data.cardCvv,
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/payment/token`,
          tokenData,
          { headers: this.getHeaders() }
        )
      );

      return response.data.token || `paytabs_token_${Date.now()}`;
    } catch (error: any) {
      throw new Error(`Failed to create payment method: ${this.extractErrorMessage(error)}`);
    }
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      // Verify signature if provided
      if (signature) {
        const config = this.getConfig();
        const crypto = require('crypto');
        const computedSignature = crypto
          .createHmac('sha256', config.serverKey)
          .update(JSON.stringify(payload))
          .digest('hex');

        if (computedSignature !== signature) {
          throw new Error('Invalid webhook signature');
        }
      }

      const status = this.mapStatusToInternal(payload.payment_result?.response_status || payload.response_status);
      
      let eventType = 'payment.updated';
      if (status === 'completed') {
        if (payload.tran_type === 'refund') {
          eventType = 'payment.refunded';
        } else if (payload.tran_type === 'capture') {
          eventType = 'payment.captured';
        } else {
          eventType = 'payment.completed';
        }
      } else if (status === 'voided') {
        eventType = 'payment.voided';
      } else if (status === 'failed') {
        eventType = 'payment.failed';
      }

      return {
        eventType,
        transactionId: payload.tran_ref || payload.transaction_ref,
        status,
        payload,
        timestamp: new Date(payload.payment_result?.transaction_time || Date.now()),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended methods

  async capturePayment(transactionId: string, amount?: string): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const baseUrl = this.getBaseUrl();

      const captureData = {
        profile_id: parseInt(config.profileId),
        tran_type: 'capture',
        tran_class: 'ecom',
        tran_ref: transactionId,
        cart_id: `capture_${Date.now()}`,
        cart_currency: 'SAR',
        cart_amount: amount ? parseFloat(amount) : undefined,
        cart_description: 'Capture payment',
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/payment/request`,
          captureData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;
      const status = this.mapStatusToInternal(result.payment_result.response_status);

      return {
        success: status === 'completed',
        transactionId: result.tran_ref,
        gatewayTransactionId: result.tran_ref,
        status,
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
      const baseUrl = this.getBaseUrl();

      const voidData = {
        profile_id: parseInt(config.profileId),
        tran_type: 'void',
        tran_class: 'ecom',
        tran_ref: transactionId,
        cart_id: `void_${Date.now()}`,
        cart_description: 'Void payment',
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/payment/request`,
          voidData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.payment_result.response_status === 'V',
        transactionId: result.tran_ref,
        gatewayTransactionId: result.tran_ref,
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
      const baseUrl = this.getBaseUrl();

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/payment/query`,
          {
            profile_id: parseInt(config.profileId),
            tran_ref: transactionId,
          },
          { headers: this.getHeaders() }
        )
      );

      return response.data;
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
      if (errorData.payment_result?.response_message) {
        return errorData.payment_result.response_message;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
