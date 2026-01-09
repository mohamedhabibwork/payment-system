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

export interface WiseConfig {
  apiToken: string;
  profileId: string;
  mode?: 'test' | 'production';
}

@Injectable()
export class WiseAdapter implements PaymentGatewayAdapter {
  private config: WiseConfig | null = null;
  private readonly testUrl: string = 'https://api.sandbox.transferwise.tech';
  private readonly prodUrl: string = 'https://api.wise.com';

  constructor(private readonly httpService: HttpService) {}

  configure(config: WiseConfig): void {
    this.config = config;
  }

  private getConfig(): WiseConfig {
    if (!this.config) {
      throw new Error('Wise adapter not configured. Call configure() first.');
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
      'Authorization': `Bearer ${config.apiToken}`,
    };
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      processing: 'pending',
      funds_converted: 'pending',
      outgoing_payment_sent: 'completed',
      bounced_back: 'failed',
      funds_refunded: 'refunded',
      cancelled: 'failed',
    };
    return statusMap[status.toLowerCase()] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const baseUrl = this.getBaseUrl();

      // Step 1: Create quote
      const quoteData = {
        sourceCurrency: data.currency.toUpperCase(),
        targetCurrency: data.metadata?.target_currency || data.currency.toUpperCase(),
        sourceAmount: parseFloat(data.amount),
        targetAmount: data.metadata?.target_amount ? parseFloat(data.metadata.target_amount) : undefined,
        profile: config.profileId,
      };

      const quoteResponse = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/v3/profiles/${config.profileId}/quotes`,
          quoteData,
          { headers: this.getHeaders() }
        )
      );

      const quote = quoteResponse.data;

      // Step 2: Create recipient account (if needed)
      // This would typically be done separately and stored

      // Step 3: Create transfer
      const transferData = {
        targetAccount: data.metadata?.recipient_account_id,
        quoteUuid: quote.id,
        customerTransactionId: data.metadata?.customer_transaction_id || `ref_${Date.now()}`,
        details: {
          reference: data.description || 'Payment',
          transferPurpose: data.metadata?.transfer_purpose || 'PAYMENT_FOR_GOODS_AND_SERVICES',
        },
      };

      const transferResponse = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/v1/transfers`,
          transferData,
          { headers: this.getHeaders() }
        )
      );

      const transfer = transferResponse.data;

      return {
        success: false, // Pending until funded
        transactionId: transfer.id.toString(),
        gatewayTransactionId: transfer.id.toString(),
        status: this.mapStatusToInternal(transfer.status),
        metadata: {
          transfer_id: transfer.id,
          quote_id: quote.id,
          status: transfer.status,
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
      // Wise doesn't have a direct refund API
      // Refunds are handled by creating a reverse transfer
      return {
        success: false,
        refundId: '',
        gatewayRefundId: '',
        status: 'failed',
        message: 'Wise refunds require creating a reverse transfer',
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
    // Wise uses recipient accounts
    return `wise_recipient_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      const status = this.mapStatusToInternal(payload.data?.current_state || payload.status);
      
      let eventType = 'transfer.updated';
      if (status === 'completed') {
        eventType = 'transfer.completed';
      } else if (status === 'failed') {
        eventType = 'transfer.failed';
      }

      return {
        eventType,
        transactionId: payload.data?.resource?.id?.toString() || payload.transfer_id,
        status,
        payload,
        timestamp: new Date(payload.data?.occurred_at || Date.now()),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  private extractErrorMessage(error: any): string {
    if (error.response?.data) {
      const errorData = error.response.data;
      if (errorData.errors && Array.isArray(errorData.errors)) {
        return errorData.errors[0].message || errorData.errors[0].code;
      }
      if (errorData.error_description) {
        return errorData.error_description;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
