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

export interface PerfectMoneyConfig {
  payeeAccount: string;
  payeeName: string;
  alternatePassphrase: string;
  mode?: 'test' | 'production';
}

@Injectable()
export class PerfectMoneyAdapter implements PaymentGatewayAdapter {
  private config: PerfectMoneyConfig | null = null;
  private readonly paymentUrl: string = 'https://perfectmoney.com/api/step1.asp';

  constructor(private readonly httpService: HttpService) {}

  configure(config: PerfectMoneyConfig): void {
    this.config = config;
  }

  private getConfig(): PerfectMoneyConfig {
    if (!this.config) {
      throw new Error('PerfectMoney adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private generateHash(data: string): string {
    const config = this.getConfig();
    const crypto = require('crypto');
    return crypto.createHash('md5').update(data + config.alternatePassphrase).digest('hex').toUpperCase();
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      pending: 'pending',
      completed: 'completed',
      success: 'completed',
      failed: 'failed',
      cancelled: 'failed',
    };
    return statusMap[status.toLowerCase()] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const paymentId = `pm_${Date.now()}`;

      // PerfectMoney uses form-based payments
      const paymentParams = new URLSearchParams({
        PAYEE_ACCOUNT: config.payeeAccount,
        PAYEE_NAME: config.payeeName,
        PAYMENT_ID: paymentId,
        PAYMENT_AMOUNT: data.amount,
        PAYMENT_UNITS: data.currency.toUpperCase(),
        STATUS_URL: data.metadata?.status_url || '',
        PAYMENT_URL: data.metadata?.payment_url || '',
        NOPAYMENT_URL: data.metadata?.nopayment_url || '',
        SUGGESTED_MEMO: data.description || 'Payment',
      });

      return {
        success: false, // Pending until completed
        transactionId: paymentId,
        gatewayTransactionId: paymentId,
        status: 'pending',
        metadata: {
          payment_id: paymentId,
          payment_url: `${this.paymentUrl}?${paymentParams.toString()}`,
          payee_account: config.payeeAccount,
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
    // PerfectMoney refunds are manual
    return {
      success: false,
      refundId: '',
      gatewayRefundId: '',
      status: 'failed',
      message: 'PerfectMoney refunds must be processed manually',
    };
  }

  async createPaymentMethod(data: PaymentMethodData): Promise<string> {
    return data.metadata?.account_id || `perfectmoney_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      // Verify V2 hash
      if (payload.V2_HASH) {
        const config = this.getConfig();
        const dataString = `${payload.PAYMENT_ID}:${payload.PAYEE_ACCOUNT}:${payload.PAYMENT_AMOUNT}:${payload.PAYMENT_UNITS}:${payload.PAYMENT_BATCH_NUM}:${payload.PAYER_ACCOUNT}:${config.alternatePassphrase}:${payload.TIMESTAMPGMT}`;
        const crypto = require('crypto');
        const computedHash = crypto.createHash('md5').update(dataString).digest('hex').toUpperCase();

        if (computedHash !== payload.V2_HASH) {
          throw new Error('Invalid V2_HASH verification');
        }
      }

      return {
        eventType: 'payment.completed',
        transactionId: payload.PAYMENT_ID,
        status: 'completed',
        payload,
        timestamp: new Date(parseInt(payload.TIMESTAMPGMT) * 1000),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  private extractErrorMessage(error: any): string {
    if (error.response?.data) {
      const errorData = error.response.data;
      if (errorData.message) {
        return errorData.message;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
