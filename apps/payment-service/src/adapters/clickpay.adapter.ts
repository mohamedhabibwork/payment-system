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

export interface ClickPayConfig {
  profileId: string;
  serverKey: string;
  mode?: 'test' | 'live';
  region?: 'ARE' | 'SAU' | 'OMN' | 'JOR' | 'EGY';
}

interface ClickPayPaymentRequest {
  profile_id: string;
  tran_type: string;
  tran_class: string;
  cart_id: string;
  cart_description: string;
  cart_currency: string;
  cart_amount: string;
  callback: string;
  return: string;
  customer_details?: {
    name?: string;
    email?: string;
    phone?: string;
    street1?: string;
    city?: string;
    state?: string;
    country?: string;
    zip?: string;
    ip?: string;
  };
  payment_method?: string;
  token?: string;
}

interface ClickPayPaymentResponse {
  tran_ref: string;
  tran_type: string;
  cart_id: string;
  cart_description: string;
  cart_currency: string;
  cart_amount: string;
  tran_total: string;
  customer_details: Record<string, any>;
  payment_result: {
    response_status: string;
    response_code: string;
    response_message: string;
    transaction_time: string;
  };
  payment_info?: {
    payment_method: string;
    payment_description?: string;
    card_type?: string;
    card_scheme?: string;
    payment_description_ar?: string;
  };
  redirect_url?: string;
}

@Injectable()
export class ClickPayAdapter implements PaymentGatewayAdapter {
  private config: ClickPayConfig | null = null;
  private readonly baseUrls: Record<string, string> = {
    ARE: 'https://secure.clickpay.com.ae',
    SAU: 'https://secure.clickpay.com.sa',
    OMN: 'https://secure.clickpay.com.om',
    JOR: 'https://secure.clickpay.com.jo',
    EGY: 'https://secure.clickpay.com.eg',
  };

  constructor(private readonly httpService: HttpService) {}

  configure(config: ClickPayConfig): void {
    this.config = config;
  }

  private getConfig(): ClickPayConfig {
    if (!this.config) {
      throw new Error('ClickPay adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getBaseUrl(): string {
    const config = this.getConfig();
    return this.baseUrls[config.region || 'SAU'];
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
      A: 'completed', // Authorized/Approved
      H: 'pending', // On hold
      P: 'pending', // Pending
      V: 'voided',
      E: 'failed', // Error
      D: 'failed', // Declined
    };
    return statusMap[status] || 'failed';
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const baseUrl = this.getBaseUrl();
      const cartId = `cart_${Date.now()}`;

      const requestData: ClickPayPaymentRequest = {
        profile_id: config.profileId,
        tran_type: data.metadata?.manual_authorization ? 'auth' : 'sale',
        tran_class: 'ecom',
        cart_id: cartId,
        cart_description: data.description || 'Payment',
        cart_currency: data.currency.toUpperCase(),
        cart_amount: parseFloat(data.amount).toFixed(2),
        callback: data.metadata?.callback_url || '',
        return: data.metadata?.return_url || '',
        customer_details: {
          name: data.metadata?.customer_name,
          email: data.metadata?.customer_email,
          phone: data.metadata?.customer_phone,
          street1: data.metadata?.customer_street,
          city: data.metadata?.customer_city,
          state: data.metadata?.customer_state,
          country: data.metadata?.customer_country,
          zip: data.metadata?.customer_zip,
          ip: data.metadata?.customer_ip,
        },
        payment_method: data.metadata?.payment_method,
        token: data.paymentMethodId,
      };

      const response = await firstValueFrom(
        this.httpService.post<ClickPayPaymentResponse>(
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
        profile_id: config.profileId,
        tran_type: 'refund',
        tran_class: 'ecom',
        tran_ref: data.transactionId,
        cart_id: `refund_${Date.now()}`,
        cart_description: data.reason || 'Refund',
        cart_currency: data.metadata?.currency || 'SAR',
        cart_amount: parseFloat(data.amount).toFixed(2),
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
        profile_id: config.profileId,
        card_number: data.cardNumber,
        card_expiry_month: data.cardExpMonth,
        card_expiry_year: data.cardExpYear,
        card_cvv: data.cardCvv,
        customer_email: data.billingDetails?.email,
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/payment/token`,
          tokenData,
          { headers: this.getHeaders() }
        )
      );

      return response.data.token || `clickpay_token_${Date.now()}`;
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
        eventType = payload.tran_type === 'refund' ? 'payment.refunded' : 'payment.completed';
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
        profile_id: config.profileId,
        tran_type: 'capture',
        tran_class: 'ecom',
        tran_ref: transactionId,
        cart_id: `capture_${Date.now()}`,
        cart_description: 'Capture payment',
        cart_currency: 'SAR',
        cart_amount: amount || undefined,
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
        profile_id: config.profileId,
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
            profile_id: config.profileId,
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
