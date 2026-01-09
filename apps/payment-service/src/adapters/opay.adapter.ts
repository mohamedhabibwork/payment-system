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

export interface OpayConfig {
  merchantId: string;
  publicKey: string;
  privateKey: string;
  mode?: 'test' | 'production';
}

@Injectable()
export class OpayAdapter implements PaymentGatewayAdapter {
  private config: OpayConfig | null = null;
  private readonly testUrl: string = 'https://sandboxapi.opaycheckout.com';
  private readonly prodUrl: string = 'https://api.opaycheckout.com';

  constructor(private readonly httpService: HttpService) {}

  configure(config: OpayConfig): void {
    this.config = config;
  }

  private getConfig(): OpayConfig {
    if (!this.config) {
      throw new Error('Opay adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getBaseUrl(): string {
    const config = this.getConfig();
    return config.mode === 'production' ? this.prodUrl : this.testUrl;
  }

  private generateSignature(data: any): string {
    const config = this.getConfig();
    const crypto = require('crypto');
    const sortedKeys = Object.keys(data).sort();
    const signString = sortedKeys.map(key => `${key}=${data[key]}`).join('&') + config.privateKey;
    return crypto.createHash('sha512').update(signString).digest('hex');
  }

  private getHeaders(data: any) {
    const config = this.getConfig();
    return {
      'Content-Type': 'application/json',
      'MerchantId': config.merchantId,
      'Authorization': `Bearer ${config.publicKey}`,
    };
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      INITIAL: 'pending',
      PENDING: 'pending',
      SUCCESS: 'completed',
      FAIL: 'failed',
      CLOSE: 'failed',
    };
    return statusMap[status] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const baseUrl = this.getBaseUrl();
      const reference = `ref_${Date.now()}`;

      const requestData = {
        reference,
        mchShortName: this.getConfig().merchantId,
        productName: data.description || 'Payment',
        productDesc: data.description || 'Payment',
        userPhone: data.metadata?.user_phone,
        userRequestIp: data.metadata?.user_ip,
        amount: {
          total: Math.round(parseFloat(data.amount)),
          currency: data.currency.toUpperCase(),
        },
        callbackUrl: data.metadata?.callback_url,
        returnUrl: data.metadata?.return_url,
        payMethod: data.metadata?.pay_method || 'BankCard',
      };

      const signature = this.generateSignature(requestData);

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/api/v3/cashier/initialize`,
          { ...requestData, signature },
          { headers: this.getHeaders(requestData) }
        )
      );

      const result = response.data;

      if (result.code !== '00000') {
        return {
          success: false,
          transactionId: reference,
          gatewayTransactionId: '',
          status: 'failed',
          message: result.message,
        };
      }

      return {
        success: false, // Pending until completed
        transactionId: result.data.reference,
        gatewayTransactionId: result.data.orderNo,
        status: 'pending',
        metadata: {
          cashier_url: result.data.cashierUrl,
          order_no: result.data.orderNo,
          reference: result.data.reference,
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
        reference: `refund_${Date.now()}`,
        orderNo: data.transactionId,
        refundAmount: {
          total: Math.round(parseFloat(data.amount)),
          currency: data.metadata?.currency || 'NGN',
        },
        reason: data.reason || 'Refund requested',
      };

      const signature = this.generateSignature(refundData);

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/api/v3/transaction/refund`,
          { ...refundData, signature },
          { headers: this.getHeaders(refundData) }
        )
      );

      const result = response.data;

      return {
        success: result.code === '00000',
        refundId: result.data?.reference || '',
        gatewayRefundId: result.data?.orderNo || '',
        status: result.code === '00000' ? 'completed' : 'failed',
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
    return `opay_method_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      // Verify signature
      if (signature) {
        const config = this.getConfig();
        const computedSignature = this.generateSignature(payload);

        if (computedSignature !== signature) {
          throw new Error('Invalid webhook signature');
        }
      }

      const status = this.mapStatusToInternal(payload.status);
      
      let eventType = 'payment.updated';
      if (status === 'completed') {
        eventType = 'payment.completed';
      } else if (status === 'failed') {
        eventType = 'payment.failed';
      }

      return {
        eventType,
        transactionId: payload.reference || payload.orderNo,
        status,
        payload,
        timestamp: new Date(payload.timestamp || Date.now()),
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
