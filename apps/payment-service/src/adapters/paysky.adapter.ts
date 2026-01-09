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

export interface PaySkyConfig {
  merchantId: string;
  terminalId: string;
  secureKey: string;
  mode?: 'test' | 'production';
}

interface PaySkyPaymentRequest {
  MerchantId: string;
  TerminalId: string;
  AmountTrxn: string;
  MerchantReference: string;
  SecureHash: string;
  CustomerEmail?: string;
  CustomerMobile?: string;
  CurrencyCode?: string;
  Description?: string;
  PaymentMethod?: string;
}

interface PaySkyPaymentResponse {
  Success: boolean;
  Message: string;
  Data: {
    TransactionId: string;
    SystemReference: string;
    NetworkReference?: string;
    MerchantReference: string;
    Amount: string;
    PaymentUrl?: string;
  };
}

@Injectable()
export class PaySkyAdapter implements PaymentGatewayAdapter {
  private config: PaySkyConfig | null = null;
  private readonly baseUrl: string = 'https://psp.paysky.io/api';

  constructor(private readonly httpService: HttpService) {}

  configure(config: PaySkyConfig): void {
    this.config = config;
  }

  private getConfig(): PaySkyConfig {
    if (!this.config) {
      throw new Error('PaySky adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private generateSecureHash(merchantRef: string, amount: string): string {
    const config = this.getConfig();
    const crypto = require('crypto');
    const data = `${config.merchantId}${config.terminalId}${merchantRef}${amount}${config.secureKey}`;
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      pending: 'pending',
      success: 'completed',
      paid: 'completed',
      failed: 'failed',
      cancelled: 'failed',
      refunded: 'refunded',
    };
    return statusMap[status.toLowerCase()] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const merchantRef = `ref_${Date.now()}`;
      const amount = parseFloat(data.amount).toFixed(2);

      const requestData: PaySkyPaymentRequest = {
        MerchantId: config.merchantId,
        TerminalId: config.terminalId,
        AmountTrxn: amount,
        MerchantReference: merchantRef,
        SecureHash: this.generateSecureHash(merchantRef, amount),
        CustomerEmail: data.metadata?.customer_email,
        CustomerMobile: data.metadata?.customer_mobile,
        CurrencyCode: data.currency.toUpperCase(),
        Description: data.description,
        PaymentMethod: data.metadata?.payment_method,
      };

      const response = await firstValueFrom(
        this.httpService.post<PaySkyPaymentResponse>(
          `${this.baseUrl}/transaction/create`,
          requestData,
          {
            headers: {
              'Content-Type': 'application/json',
            },
          }
        )
      );

      const result = response.data;

      if (!result.Success) {
        return {
          success: false,
          transactionId: '',
          gatewayTransactionId: '',
          status: 'failed',
          message: result.Message,
        };
      }

      return {
        success: false, // Pending until completed
        transactionId: result.Data.TransactionId,
        gatewayTransactionId: result.Data.SystemReference,
        status: 'pending',
        metadata: {
          transaction_id: result.Data.TransactionId,
          system_reference: result.Data.SystemReference,
          merchant_reference: result.Data.MerchantReference,
          payment_url: result.Data.PaymentUrl,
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
        MerchantId: config.merchantId,
        TerminalId: config.terminalId,
        SystemReference: data.transactionId,
        AmountTrxn: parseFloat(data.amount).toFixed(2),
        Reason: data.reason || 'Refund',
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/transaction/refund`,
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
        success: result.Success,
        refundId: result.Data?.TransactionId || '',
        gatewayRefundId: result.Data?.SystemReference || '',
        status: result.Success ? 'completed' : 'failed',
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
    // PaySky tokenization
    return `paysky_token_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      const status = this.mapStatusToInternal(payload.TransactionStatus || payload.Status || 'pending');
      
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
        transactionId: payload.TransactionId || payload.SystemReference,
        status,
        payload,
        timestamp: new Date(payload.TransactionDate || Date.now()),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended methods

  async fetchPayment(systemReference: string): Promise<any> {
    try {
      const config = this.getConfig();

      const queryData = {
        MerchantId: config.merchantId,
        TerminalId: config.terminalId,
        SystemReference: systemReference,
      };

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/transaction/query`,
          queryData,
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

  private extractErrorMessage(error: any): string {
    if (error.response?.data) {
      const errorData = error.response.data;
      if (errorData.Message) {
        return errorData.Message;
      }
      if (errorData.ErrorMessage) {
        return errorData.ErrorMessage;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
