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

export interface ChangellyConfig {
  apiKey: string;
  apiSecret: string;
  mode?: 'test' | 'production';
}

@Injectable()
export class ChangellyAdapter implements PaymentGatewayAdapter {
  private config: ChangellyConfig | null = null;
  private readonly baseUrl: string = 'https://api.changelly.com';

  constructor(private readonly httpService: HttpService) {}

  configure(config: ChangellyConfig): void {
    this.config = config;
  }

  private getConfig(): ChangellyConfig {
    if (!this.config) {
      throw new Error('Changelly adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private generateSignature(message: string): string {
    const config = this.getConfig();
    const crypto = require('crypto');
    return crypto.createHmac('sha512', config.apiSecret).update(message).digest('hex');
  }

  private getHeaders(message: string) {
    const config = this.getConfig();
    return {
      'Content-Type': 'application/json',
      'api-key': config.apiKey,
      'sign': this.generateSignature(message),
    };
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      new: 'pending',
      waiting: 'pending',
      confirming: 'pending',
      exchanging: 'pending',
      sending: 'pending',
      finished: 'completed',
      failed: 'failed',
      refunded: 'refunded',
      overdue: 'failed',
      hold: 'pending',
    };
    return statusMap[status.toLowerCase()] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const requestId = `req_${Date.now()}`;
      
      const requestData = {
        id: requestId,
        jsonrpc: '2.0',
        method: 'createTransaction',
        params: {
          from: data.metadata?.from_currency || 'btc',
          to: data.currency.toLowerCase(),
          address: data.metadata?.destination_address,
          extraId: data.metadata?.extra_id,
          amount: data.amount,
          refundAddress: data.metadata?.refund_address,
          refundExtraId: data.metadata?.refund_extra_id,
        },
      };

      const message = JSON.stringify(requestData);

      const response = await firstValueFrom(
        this.httpService.post(
          this.baseUrl,
          requestData,
          { headers: this.getHeaders(message) }
        )
      );

      const result = response.data.result;

      return {
        success: false, // Pending until completed
        transactionId: result.id,
        gatewayTransactionId: result.id,
        status: this.mapStatusToInternal(result.status),
        metadata: {
          id: result.id,
          payinAddress: result.payinAddress,
          payinExtraId: result.payinExtraId,
          payoutAddress: result.payoutAddress,
          payoutExtraId: result.payoutExtraId,
          amountExpectedFrom: result.amountExpectedFrom,
          amountExpectedTo: result.amountExpectedTo,
          currencyFrom: result.currencyFrom,
          currencyTo: result.currencyTo,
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
    // Changelly exchanges are non-reversible
    return {
      success: false,
      refundId: '',
      gatewayRefundId: '',
      status: 'failed',
      message: 'Changelly transactions are non-reversible',
    };
  }

  async createPaymentMethod(data: PaymentMethodData): Promise<string> {
    return data.metadata?.crypto_address || `changelly_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      const status = this.mapStatusToInternal(payload.status);
      
      let eventType = 'exchange.updated';
      if (status === 'completed') {
        eventType = 'exchange.finished';
      } else if (status === 'failed') {
        eventType = 'exchange.failed';
      }

      return {
        eventType,
        transactionId: payload.id,
        status,
        payload,
        timestamp: new Date(payload.createdAt || Date.now()),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended methods

  async fetchTransaction(transactionId: string): Promise<any> {
    try {
      const requestId = `req_${Date.now()}`;
      
      const requestData = {
        id: requestId,
        jsonrpc: '2.0',
        method: 'getStatus',
        params: { id: transactionId },
      };

      const message = JSON.stringify(requestData);

      const response = await firstValueFrom(
        this.httpService.post(
          this.baseUrl,
          requestData,
          { headers: this.getHeaders(message) }
        )
      );

      return response.data.result;
    } catch (error: any) {
      throw new Error(`Failed to fetch transaction: ${this.extractErrorMessage(error)}`);
    }
  }

  async getMinAmount(fromCurrency: string, toCurrency: string): Promise<number> {
    try {
      const requestId = `req_${Date.now()}`;
      
      const requestData = {
        id: requestId,
        jsonrpc: '2.0',
        method: 'getMinAmount',
        params: { from: fromCurrency, to: toCurrency },
      };

      const message = JSON.stringify(requestData);

      const response = await firstValueFrom(
        this.httpService.post(
          this.baseUrl,
          requestData,
          { headers: this.getHeaders(message) }
        )
      );

      return parseFloat(response.data.result);
    } catch (error: any) {
      throw new Error(`Failed to get min amount: ${this.extractErrorMessage(error)}`);
    }
  }

  async getExchangeAmount(fromAmount: string, fromCurrency: string, toCurrency: string): Promise<number> {
    try {
      const requestId = `req_${Date.now()}`;
      
      const requestData = {
        id: requestId,
        jsonrpc: '2.0',
        method: 'getExchangeAmount',
        params: {
          from: fromCurrency,
          to: toCurrency,
          amount: fromAmount,
        },
      };

      const message = JSON.stringify(requestData);

      const response = await firstValueFrom(
        this.httpService.post(
          this.baseUrl,
          requestData,
          { headers: this.getHeaders(message) }
        )
      );

      return parseFloat(response.data.result);
    } catch (error: any) {
      throw new Error(`Failed to get exchange amount: ${this.extractErrorMessage(error)}`);
    }
  }

  private extractErrorMessage(error: any): string {
    if (error.response?.data) {
      const errorData = error.response.data;
      if (errorData.error?.message) {
        return errorData.error.message;
      }
      if (errorData.message) {
        return errorData.message;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
