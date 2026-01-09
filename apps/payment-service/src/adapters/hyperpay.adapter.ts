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

export interface HyperPayConfig {
  entityId: string;
  accessToken: string;
  mode?: 'test' | 'live';
}

interface HyperPayCheckoutRequest {
  entityId: string;
  amount: string;
  currency: string;
  paymentType: 'DB' | 'PA' | 'RF';
  customer?: {
    email?: string;
    givenName?: string;
    surname?: string;
  };
  billing?: Record<string, any>;
  shipping?: Record<string, any>;
  merchantTransactionId?: string;
  createRegistration?: boolean;
}

interface HyperPayCheckoutResponse {
  id: string;
  buildNumber: string;
  timestamp: string;
  ndc: string;
  result: {
    code: string;
    description: string;
  };
}

interface HyperPayPaymentStatus {
  id: string;
  paymentType: string;
  paymentBrand: string;
  amount: string;
  currency: string;
  descriptor: string;
  result: {
    code: string;
    description: string;
  };
  registrationId?: string;
  card?: {
    bin: string;
    last4Digits: string;
    holder: string;
    expiryMonth: string;
    expiryYear: string;
  };
  risk?: {
    score: string;
  };
  timestamp: string;
}

@Injectable()
export class HyperPayAdapter implements PaymentGatewayAdapter {
  private config: HyperPayConfig | null = null;
  private readonly testUrl: string = 'https://test.oppwa.com';
  private readonly liveUrl: string = 'https://oppwa.com';

  constructor(private readonly httpService: HttpService) {}

  configure(config: HyperPayConfig): void {
    this.config = config;
  }

  private getConfig(): HyperPayConfig {
    if (!this.config) {
      throw new Error('HyperPay adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getBaseUrl(): string {
    const config = this.getConfig();
    return config.mode === 'live' ? this.liveUrl : this.testUrl;
  }

  private getHeaders() {
    const config = this.getConfig();
    return {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Bearer ${config.accessToken}`,
    };
  }

  private parseResultCode(code: string): { success: boolean; status: string } {
    // HyperPay result codes starting with:
    // 000.000 - 000.100 = successful
    // 800.xxx = pending
    // Others = failed
    
    if (code.startsWith('000.000') || code.startsWith('000.100')) {
      return { success: true, status: 'completed' };
    }
    
    if (code.startsWith('800.')) {
      return { success: false, status: 'pending' };
    }
    
    return { success: false, status: 'failed' };
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const baseUrl = this.getBaseUrl();

      // Step 1: Create checkout
      const checkoutData = new URLSearchParams({
        entityId: config.entityId,
        amount: parseFloat(data.amount).toFixed(2),
        currency: data.currency.toUpperCase(),
        paymentType: data.metadata?.manual_authorization ? 'PA' : 'DB',
      });

      if (data.metadata?.customer_email) {
        checkoutData.append('customer.email', data.metadata.customer_email);
      }

      if (data.metadata?.merchant_transaction_id) {
        checkoutData.append('merchantTransactionId', data.metadata.merchant_transaction_id);
      }

      if (data.metadata?.create_registration) {
        checkoutData.append('createRegistration', 'true');
      }

      const checkoutResponse = await firstValueFrom(
        this.httpService.post<HyperPayCheckoutResponse>(
          `${baseUrl}/v1/checkouts`,
          checkoutData.toString(),
          { headers: this.getHeaders() }
        )
      );

      const checkout = checkoutResponse.data;
      const parseResult = this.parseResultCode(checkout.result.code);

      return {
        success: parseResult.success,
        transactionId: checkout.id,
        gatewayTransactionId: checkout.id,
        status: parseResult.status,
        metadata: {
          checkout_id: checkout.id,
          ndc: checkout.ndc,
          result_code: checkout.result.code,
          result_description: checkout.result.description,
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

      const refundData = new URLSearchParams({
        entityId: config.entityId,
        amount: parseFloat(data.amount).toFixed(2),
        paymentType: 'RF',
        currency: data.metadata?.currency || 'SAR',
      });

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/v1/payments/${data.transactionId}`,
          refundData.toString(),
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;
      const parseResult = this.parseResultCode(result.result.code);

      return {
        success: parseResult.success,
        refundId: result.id,
        gatewayRefundId: result.id,
        status: parseResult.status === 'completed' ? 'completed' : 'failed',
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

      const registrationData = new URLSearchParams({
        entityId: config.entityId,
        paymentBrand: data.metadata?.payment_brand || 'VISA',
        'card.number': data.cardNumber || '',
        'card.holder': data.billingDetails?.name || 'Card Holder',
        'card.expiryMonth': data.cardExpMonth || '',
        'card.expiryYear': data.cardExpYear || '',
        'card.cvv': data.cardCvv || '',
      });

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/v1/registrations`,
          registrationData.toString(),
          { headers: this.getHeaders() }
        )
      );

      return response.data.id || `hyperpay_token_${Date.now()}`;
    } catch (error: any) {
      throw new Error(`Failed to create payment method: ${this.extractErrorMessage(error)}`);
    }
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      const parseResult = this.parseResultCode(payload.result?.code || '');
      
      let eventType = 'payment.updated';
      if (parseResult.success) {
        eventType = 'payment.completed';
      } else if (parseResult.status === 'pending') {
        eventType = 'payment.pending';
      } else {
        eventType = 'payment.failed';
      }

      return {
        eventType,
        transactionId: payload.id || payload.merchantTransactionId,
        status: parseResult.status,
        payload,
        timestamp: new Date(payload.timestamp || Date.now()),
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

      const captureData = new URLSearchParams({
        entityId: config.entityId,
        paymentType: 'CP',
      });

      if (amount) {
        captureData.append('amount', parseFloat(amount).toFixed(2));
      }

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/v1/payments/${transactionId}`,
          captureData.toString(),
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;
      const parseResult = this.parseResultCode(result.result.code);

      return {
        success: parseResult.success,
        transactionId: result.id,
        gatewayTransactionId: result.id,
        status: parseResult.status,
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

      const voidData = new URLSearchParams({
        entityId: config.entityId,
        paymentType: 'RV',
      });

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/v1/payments/${transactionId}`,
          voidData.toString(),
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;
      const parseResult = this.parseResultCode(result.result.code);

      return {
        success: parseResult.success,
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

  async fetchPayment(transactionId: string): Promise<HyperPayPaymentStatus> {
    try {
      const config = this.getConfig();
      const baseUrl = this.getBaseUrl();

      const response = await firstValueFrom(
        this.httpService.get<HyperPayPaymentStatus>(
          `${baseUrl}/v1/payments/${transactionId}`,
          {
            headers: {
              Authorization: `Bearer ${config.accessToken}`,
            },
            params: {
              entityId: config.entityId,
            },
          }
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
      if (errorData.result?.description) {
        return errorData.result.description;
      }
      if (errorData.message) {
        return errorData.message;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
