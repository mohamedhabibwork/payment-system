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

export interface ThawaniConfig {
  apiKey: string;
  publishableKey: string;
  mode?: 'test' | 'production';
}

interface ThawaniSessionRequest {
  client_reference_id: string;
  mode: string;
  products: Array<{
    name: string;
    quantity: number;
    unit_amount: number;
  }>;
  success_url: string;
  cancel_url: string;
  metadata?: Record<string, any>;
}

interface ThawaniSessionResponse {
  data: {
    session_id: string;
    invoice: {
      id: string;
      customer_id: string;
      products: any[];
      total_amount: number;
      mode: string;
      status: string;
    };
  };
  success: boolean;
}

@Injectable()
export class ThawaniAdapter implements PaymentGatewayAdapter {
  private config: ThawaniConfig | null = null;
  private readonly testUrl: string = 'https://uatcheckout.thawani.om/api/v1';
  private readonly prodUrl: string = 'https://checkout.thawani.om/api/v1';

  constructor(private readonly httpService: HttpService) {}

  configure(config: ThawaniConfig): void {
    this.config = config;
  }

  private getConfig(): ThawaniConfig {
    if (!this.config) {
      throw new Error('Thawani adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getBaseUrl(): string {
    const config = this.getConfig();
    return config.mode === 'production' ? this.prodUrl : this.testUrl;
  }

  private getHeaders() {
    const config = this.getConfig();
    return {
      'Content-Type': 'application/json',
      'thawani-api-key': config.apiKey,
    };
  }

  private convertAmount(amount: string): number {
    // Thawani uses baisa (1000 baisa = 1 OMR)
    return Math.round(parseFloat(amount) * 1000);
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      unpaid: 'pending',
      paid: 'completed',
      cancelled: 'failed',
      expired: 'failed',
    };
    return statusMap[status] || status;
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const baseUrl = this.getBaseUrl();
      const clientReferenceId = `ref_${Date.now()}`;

      const requestData: ThawaniSessionRequest = {
        client_reference_id: clientReferenceId,
        mode: 'payment',
        products: [
          {
            name: data.description || 'Payment',
            quantity: 1,
            unit_amount: this.convertAmount(data.amount),
          },
        ],
        success_url: data.metadata?.success_url || '',
        cancel_url: data.metadata?.cancel_url || '',
        metadata: data.metadata,
      };

      const response = await firstValueFrom(
        this.httpService.post<ThawaniSessionResponse>(
          `${baseUrl}/checkout/session`,
          requestData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      if (!result.success) {
        return {
          success: false,
          transactionId: '',
          gatewayTransactionId: '',
          status: 'failed',
          message: 'Session creation failed',
        };
      }

      return {
        success: false, // Pending until user completes payment
        transactionId: result.data.session_id,
        gatewayTransactionId: result.data.session_id,
        status: 'pending',
        metadata: {
          session_id: result.data.session_id,
          invoice_id: result.data.invoice.id,
          checkout_url: `${this.getBaseUrl()}/pay/${result.data.session_id}?key=${this.getConfig().publishableKey}`,
          total_amount: result.data.invoice.total_amount,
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

      const refundData = {
        payment_id: data.transactionId,
        reason: data.reason || 'Customer requested refund',
        metadata: data.metadata,
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/refunds`,
          refundData,
          { headers: this.getHeaders() }
        )
      );

      const result = response.data;

      return {
        success: result.success,
        refundId: result.data?.id || '',
        gatewayRefundId: result.data?.id || '',
        status: result.success ? 'completed' : 'failed',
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
    // Thawani uses session-based payments
    return `thawani_method_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      const status = this.mapStatusToInternal(payload.status);
      
      let eventType = 'payment.updated';
      if (status === 'completed') {
        eventType = 'payment.paid';
      } else if (status === 'failed') {
        eventType = 'payment.failed';
      }

      return {
        eventType,
        transactionId: payload.session_id || payload.payment_id,
        status,
        payload,
        timestamp: new Date(payload.created_at || Date.now()),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended methods

  async fetchSession(sessionId: string): Promise<any> {
    try {
      const baseUrl = this.getBaseUrl();

      const response = await firstValueFrom(
        this.httpService.get(
          `${baseUrl}/checkout/session/${sessionId}`,
          { headers: this.getHeaders() }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to fetch session: ${this.extractErrorMessage(error)}`);
    }
  }

  private extractErrorMessage(error: any): string {
    if (error.response?.data) {
      const errorData = error.response.data;
      if (errorData.description) {
        return errorData.description;
      }
      if (errorData.message) {
        return errorData.message;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
