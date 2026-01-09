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

export interface TapConfig {
  secretKey: string;
  mode?: 'test' | 'live';
}

interface TapChargeRequest {
  amount: number;
  currency: string;
  threeDSecure: boolean;
  save_card: boolean;
  description?: string;
  statement_descriptor?: string;
  metadata?: Record<string, any>;
  reference?: {
    transaction?: string;
    order?: string;
  };
  receipt?: {
    email?: boolean;
    sms?: boolean;
  };
  customer?: {
    first_name?: string;
    middle_name?: string;
    last_name?: string;
    email?: string;
    phone?: {
      country_code?: string;
      number?: string;
    };
  };
  source?: {
    id?: string;
    type?: string;
  };
  post?: {
    url?: string;
  };
  redirect?: {
    url?: string;
  };
}

interface TapChargeResponse {
  id: string;
  object: string;
  live_mode: boolean;
  api_version: string;
  method: string;
  status: string;
  amount: number;
  currency: string;
  threeDSecure: boolean;
  card?: {
    id: string;
    object: string;
    first_six: string;
    last_four: string;
    brand: string;
    exp_month: number;
    exp_year: number;
    name: string;
  };
  transaction?: {
    timezone: string;
    created: string;
    url: string;
    expiry: {
      period: number;
      type: string;
    };
    asynchronous: boolean;
    amount: number;
    currency: string;
  };
  reference?: {
    acquirer?: string;
    gateway?: string;
    payment?: string;
    track?: string;
    transaction?: string;
    order?: string;
  };
  response?: {
    code: string;
    message: string;
  };
  receipt?: {
    id: string;
    email: boolean;
    sms: boolean;
  };
  customer?: {
    id: string;
    first_name: string;
    middle_name: string;
    last_name: string;
    email: string;
    phone: {
      country_code: string;
      number: string;
    };
  };
  source?: {
    id: string;
    type: string;
    payment_method: string;
    payment_type: string;
    channel: string;
  };
  redirect?: {
    status: string;
    url: string;
  };
  post?: {
    status: string;
    url: string;
  };
}

@Injectable()
export class TapAdapter implements PaymentGatewayAdapter {
  private config: TapConfig | null = null;
  private readonly baseUrl: string = 'https://api.tap.company/v2';

  constructor(private readonly httpService: HttpService) {}

  configure(config: TapConfig): void {
    this.config = config;
  }

  private getConfig(): TapConfig {
    if (!this.config) {
      throw new Error('Tap adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getHeaders() {
    const config = this.getConfig();
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.secretKey}`,
    };
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      INITIATED: 'pending',
      ABANDONED: 'failed',
      CANCELLED: 'failed',
      FAILED: 'failed',
      DECLINED: 'failed',
      RESTRICTED: 'failed',
      CAPTURED: 'completed',
      VOID: 'voided',
      TIMEDOUT: 'failed',
      UNKNOWN: 'pending',
      AUTHORIZED: 'authorized',
    };
    return statusMap[status] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const chargeData: TapChargeRequest = {
        amount: parseFloat(data.amount),
        currency: data.currency.toUpperCase(),
        threeDSecure: data.metadata?.three_d_secure !== false,
        save_card: data.metadata?.save_card || false,
        description: data.description,
        statement_descriptor: data.metadata?.statement_descriptor,
        metadata: data.metadata,
        reference: {
          transaction: data.metadata?.transaction_reference,
          order: data.metadata?.order_id,
        },
        receipt: {
          email: data.metadata?.send_receipt_email || false,
          sms: data.metadata?.send_receipt_sms || false,
        },
        customer: {
          first_name: data.metadata?.customer_first_name,
          last_name: data.metadata?.customer_last_name,
          email: data.metadata?.customer_email,
          phone: data.metadata?.customer_phone ? {
            country_code: data.metadata.customer_phone_country_code || '+965',
            number: data.metadata.customer_phone,
          } : undefined,
        },
        post: {
          url: data.metadata?.webhook_url,
        },
        redirect: {
          url: data.metadata?.redirect_url,
        },
      };

      // Add source if token provided
      if (data.paymentMethodId) {
        chargeData.source = {
          id: data.paymentMethodId,
        };
      }

      const response = await firstValueFrom(
        this.httpService.post<TapChargeResponse>(
          `${this.baseUrl}/charges`,
          chargeData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'CAPTURED',
        transactionId: result.id,
        gatewayTransactionId: result.id,
        status: this.mapStatusToInternal(result.status),
        metadata: {
          tap_id: result.id,
          card_id: result.card?.id,
          card_brand: result.card?.brand,
          card_last_four: result.card?.last_four,
          transaction_url: result.transaction?.url,
          redirect_url: result.redirect?.url,
          reference: result.reference,
          response_code: result.response?.code,
          response_message: result.response?.message,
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
        charge_id: data.transactionId,
        amount: parseFloat(data.amount),
        currency: data.metadata?.currency || 'SAR',
        description: data.reason || 'Refund requested',
        reason: data.reason,
        metadata: data.metadata,
        post: {
          url: data.metadata?.webhook_url,
        },
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/refunds`,
          refundData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'CAPTURED' || result.status === 'SUCCESS',
        refundId: result.id,
        gatewayRefundId: result.id,
        status: result.status === 'CAPTURED' || result.status === 'SUCCESS' ? 'completed' : 'failed',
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
      const cardData = {
        number: data.cardNumber,
        exp_month: data.cardExpMonth,
        exp_year: data.cardExpYear,
        cvc: data.cardCvv,
        name: data.billingDetails?.name || 'Card Holder',
        address: data.billingDetails?.address,
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/tokens`,
          { card: cardData },
          { headers: this.getHeaders() }
        )
      );

      return response.data.id || `tap_token_${Date.now()}`;
    } catch (error: any) {
      throw new Error(`Failed to create payment method: ${this.extractErrorMessage(error)}`);
    }
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      // Tap sends webhook signature in x-tap-signature header
      // Verify if signature is provided
      if (signature) {
        const config = this.getConfig();
        const crypto = require('crypto');
        const computedSignature = crypto
          .createHmac('sha256', config.secretKey)
          .update(JSON.stringify(payload))
          .digest('hex');

        if (computedSignature !== signature) {
          throw new Error('Invalid webhook signature');
        }
      }

      const status = this.mapStatusToInternal(payload.status || payload.object?.status);
      
      let eventType = 'payment.updated';
      if (status === 'completed') {
        eventType = 'payment.captured';
      } else if (status === 'authorized') {
        eventType = 'payment.authorized';
      } else if (status === 'failed') {
        eventType = 'payment.failed';
      }

      return {
        eventType,
        transactionId: payload.id || payload.object?.id,
        status,
        payload,
        timestamp: new Date(payload.created || Date.now()),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended methods

  async capturePayment(transactionId: string, amount?: string): Promise<PaymentResult> {
    try {
      const captureData: any = {
        amount: amount ? parseFloat(amount) : undefined,
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/charges/${transactionId}/capture`,
          captureData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'CAPTURED',
        transactionId: result.id,
        gatewayTransactionId: result.id,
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
      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/charges/${transactionId}/void`,
          {},
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'VOID',
        transactionId: result.id,
        gatewayTransactionId: result.id,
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

  async fetchPayment(transactionId: string): Promise<TapChargeResponse> {
    try {
      const response = await firstValueFrom(
        this.httpService.get<TapChargeResponse>(
          `${this.baseUrl}/charges/${transactionId}`,
          { headers: this.getHeaders() }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to fetch payment: ${this.extractErrorMessage(error)}`);
    }
  }

  async updatePayment(transactionId: string, data: any): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.httpService.put(
          `${this.baseUrl}/charges/${transactionId}`,
          data,
          { headers: this.getHeaders() }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to update payment: ${this.extractErrorMessage(error)}`);
    }
  }

  private extractErrorMessage(error: any): string {
    if (error.response?.data) {
      const errorData = error.response.data;
      if (errorData.errors && Array.isArray(errorData.errors) && errorData.errors.length > 0) {
        return errorData.errors[0].description || errorData.errors[0].message;
      }
      if (errorData.message) {
        return errorData.message;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
