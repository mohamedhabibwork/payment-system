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

export interface CoinPaymentsConfig {
  merchantId: string;
  ipnSecret: string;
  publicKey: string;
  privateKey: string;
  mode?: 'test' | 'production';
}

@Injectable()
export class CoinPaymentsAdapter implements PaymentGatewayAdapter {
  private config: CoinPaymentsConfig | null = null;
  private readonly baseUrl: string = 'https://www.coinpayments.net/api.php';

  constructor(private readonly httpService: HttpService) {}

  configure(config: CoinPaymentsConfig): void {
    this.config = config;
  }

  private getConfig(): CoinPaymentsConfig {
    if (!this.config) {
      throw new Error('CoinPayments adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private generateHMAC(data: string): string {
    const config = this.getConfig();
    const crypto = require('crypto');
    return crypto.createHmac('sha512', config.privateKey).update(data).digest('hex');
  }

  private getHeaders(params: string) {
    const config = this.getConfig();
    return {
      'Content-Type': 'application/x-www-form-urlencoded',
      HMAC: this.generateHMAC(params),
    };
  }

  private mapStatusToInternal(status: number | string): string {
    const statusMap: Record<string, string> = {
      '0': 'pending', // Waiting for buyer funds
      '1': 'pending', // Funds received, confirming
      '2': 'pending', // Queued for nightly payout
      '100': 'completed', // Payment complete
      '-1': 'failed', // Cancelled / Timed Out
      '-2': 'failed', // Refunded
    };
    return statusMap[status.toString()] || 'pending';
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      
      const params = new URLSearchParams({
        version: '1',
        cmd: 'create_transaction',
        key: config.publicKey,
        format: 'json',
        amount: data.amount,
        currency1: data.currency.toUpperCase(),
        currency2: data.metadata?.pay_currency || 'BTC',
        buyer_email: data.metadata?.buyer_email || '',
        item_name: data.description || 'Payment',
        item_number: data.metadata?.item_number || '',
        invoice: data.metadata?.invoice || '',
        custom: data.metadata?.custom || '',
        ipn_url: data.metadata?.ipn_url || '',
        success_url: data.metadata?.success_url || '',
        cancel_url: data.metadata?.cancel_url || '',
      });

      const response = await firstValueFrom(
        this.httpService.post(
          this.baseUrl,
          params.toString(),
          { headers: this.getHeaders(params.toString()) }
        )
      );

      const result = response.data;

      if (result.error !== 'ok') {
        return {
          success: false,
          transactionId: '',
          gatewayTransactionId: '',
          status: 'failed',
          message: result.error,
        };
      }

      return {
        success: false, // Pending until confirmed
        transactionId: result.result.txn_id,
        gatewayTransactionId: result.result.txn_id,
        status: 'pending',
        metadata: {
          txn_id: result.result.txn_id,
          address: result.result.address,
          amount: result.result.amount,
          confirms_needed: result.result.confirms_needed,
          timeout: result.result.timeout,
          status_url: result.result.status_url,
          qrcode_url: result.result.qrcode_url,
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
      // CoinPayments doesn't support automatic refunds through API
      // Refunds must be done manually through dashboard
      return {
        success: false,
        refundId: '',
        gatewayRefundId: '',
        status: 'failed',
        message: 'CoinPayments refunds must be processed manually through the dashboard',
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
    // CoinPayments uses cryptocurrency addresses
    return data.metadata?.crypto_address || `coinpayments_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      // Verify IPN HMAC
      if (signature) {
        const config = this.getConfig();
        const crypto = require('crypto');
        const hmac = crypto.createHmac('sha512', config.ipnSecret);
        
        // CoinPayments sends the body as form data
        const body = new URLSearchParams(payload).toString();
        hmac.update(body);
        const computedHmac = hmac.digest('hex');

        if (computedHmac !== signature) {
          throw new Error('Invalid IPN signature');
        }
      }

      const status = this.mapStatusToInternal(payload.status || payload.ipn_type);
      
      let eventType = 'payment.updated';
      if (status === 'completed') {
        eventType = 'payment.completed';
      } else if (status === 'failed') {
        eventType = 'payment.failed';
      }

      return {
        eventType,
        transactionId: payload.txn_id,
        status,
        payload,
        timestamp: new Date(),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended methods

  async fetchPayment(txnId: string): Promise<any> {
    try {
      const config = this.getConfig();

      const params = new URLSearchParams({
        version: '1',
        cmd: 'get_tx_info',
        key: config.publicKey,
        format: 'json',
        txid: txnId,
      });

      const response = await firstValueFrom(
        this.httpService.post(
          this.baseUrl,
          params.toString(),
          { headers: this.getHeaders(params.toString()) }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to fetch payment: ${this.extractErrorMessage(error)}`);
    }
  }

  async getCallbackAddress(currency: string): Promise<any> {
    try {
      const config = this.getConfig();

      const params = new URLSearchParams({
        version: '1',
        cmd: 'get_callback_address',
        key: config.publicKey,
        format: 'json',
        currency,
        ipn_url: '',
      });

      const response = await firstValueFrom(
        this.httpService.post(
          this.baseUrl,
          params.toString(),
          { headers: this.getHeaders(params.toString()) }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to get callback address: ${this.extractErrorMessage(error)}`);
    }
  }

  async getRates(): Promise<any> {
    try {
      const config = this.getConfig();

      const params = new URLSearchParams({
        version: '1',
        cmd: 'rates',
        key: config.publicKey,
        format: 'json',
        accepted: '1',
      });

      const response = await firstValueFrom(
        this.httpService.post(
          this.baseUrl,
          params.toString(),
          { headers: this.getHeaders(params.toString()) }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to get rates: ${this.extractErrorMessage(error)}`);
    }
  }

  private extractErrorMessage(error: any): string {
    if (error.response?.data) {
      const errorData = error.response.data;
      if (errorData.error && errorData.error !== 'ok') {
        return errorData.error;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
