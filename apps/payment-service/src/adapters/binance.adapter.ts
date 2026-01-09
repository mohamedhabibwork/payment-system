import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as crypto from 'crypto';
import {
  PaymentGatewayAdapter,
  PaymentRequest,
  PaymentResult,
  RefundRequest,
  RefundResult,
  PaymentMethodData,
  WebhookEvent,
} from './payment-gateway.interface';

export interface BinanceConfig {
  apiKey: string;
  apiSecret: string;
  merchantId: string;
  mode?: 'test' | 'production';
}

interface BinanceOrderRequest {
  env: {
    terminalType: string;
  };
  merchantTradeNo: string;
  orderAmount: number;
  currency: string;
  goods: {
    goodsType: string;
    goodsCategory: string;
    referenceGoodsId: string;
    goodsName: string;
  };
  buyer?: {
    referenceBuyerId?: string;
    buyerEmail?: string;
  };
}

interface BinanceOrderResponse {
  status: string;
  code: string;
  data: {
    prepayId: string;
    terminalType: string;
    expireTime: number;
    qrcodeLink: string;
    qrContent: string;
    checkoutUrl: string;
    deeplink: string;
    universalUrl: string;
  };
}

@Injectable()
export class BinanceAdapter implements PaymentGatewayAdapter {
  private config: BinanceConfig | null = null;
  private readonly testUrl: string = 'https://bpay.binanceapi.com';
  private readonly prodUrl: string = 'https://bpay.binanceapi.com';

  constructor(private readonly httpService: HttpService) {}

  configure(config: BinanceConfig): void {
    this.config = config;
  }

  private getConfig(): BinanceConfig {
    if (!this.config) {
      throw new Error('Binance adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  private getBaseUrl(): string {
    const config = this.getConfig();
    return config.mode === 'production' ? this.prodUrl : this.testUrl;
  }

  private generateSignature(timestamp: number, payload: string): string {
    const config = this.getConfig();
    const message = `${timestamp}\n${config.apiKey}\n${payload}`;
    return crypto
      .createHmac('sha512', config.apiSecret)
      .update(message)
      .digest('hex')
      .toUpperCase();
  }

  private getHeaders(payload: string) {
    const config = this.getConfig();
    const timestamp = Date.now();
    const signature = this.generateSignature(timestamp, payload);

    return {
      'Content-Type': 'application/json',
      'BinancePay-Timestamp': timestamp.toString(),
      'BinancePay-Nonce': crypto.randomBytes(32).toString('hex'),
      'BinancePay-Certificate-SN': config.apiKey,
      'BinancePay-Signature': signature,
    };
  }

  private mapStatusToInternal(status: string): string {
    const statusMap: Record<string, string> = {
      INITIAL: 'pending',
      PENDING: 'pending',
      PAID: 'completed',
      CANCELED: 'failed',
      ERROR: 'failed',
      REFUNDING: 'pending',
      REFUNDED: 'refunded',
      EXPIRED: 'failed',
    };
    return statusMap[status] || status.toLowerCase();
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const baseUrl = this.getBaseUrl();
      const merchantTradeNo = `order_${Date.now()}`;

      const requestData: BinanceOrderRequest = {
        env: {
          terminalType: data.metadata?.terminal_type || 'WEB',
        },
        merchantTradeNo,
        orderAmount: parseFloat(data.amount),
        currency: data.currency.toUpperCase(),
        goods: {
          goodsType: data.metadata?.goods_type || '01',
          goodsCategory: data.metadata?.goods_category || 'Z000',
          referenceGoodsId: data.metadata?.reference_goods_id || merchantTradeNo,
          goodsName: data.description || 'Payment',
        },
        buyer: {
          referenceBuyerId: data.customerId,
          buyerEmail: data.metadata?.buyer_email,
        },
      };

      const payload = JSON.stringify(requestData);
      const response = await firstValueFrom(
        this.httpService.post<BinanceOrderResponse>(
          `${baseUrl}/binancepay/openapi/v2/order`,
          requestData,
          { headers: this.getHeaders(payload) }
        )
      );

      const result = response.data;

      if (result.status !== 'SUCCESS') {
        return {
          success: false,
          transactionId: merchantTradeNo,
          gatewayTransactionId: '',
          status: 'failed',
          message: result.code,
        };
      }

      return {
        success: false, // Status is pending until paid
        transactionId: result.data.prepayId,
        gatewayTransactionId: result.data.prepayId,
        status: 'pending',
        metadata: {
          prepay_id: result.data.prepayId,
          qrcode_link: result.data.qrcodeLink,
          qr_content: result.data.qrContent,
          checkout_url: result.data.checkoutUrl,
          deeplink: result.data.deeplink,
          universal_url: result.data.universalUrl,
          expire_time: result.data.expireTime,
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
      const refundRequestId = `refund_${Date.now()}`;

      const refundData = {
        refundRequestId,
        prepayId: data.transactionId,
        refundAmount: parseFloat(data.amount),
        refundReason: data.reason || 'Customer requested refund',
      };

      const payload = JSON.stringify(refundData);
      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/binancepay/openapi/v2/order/refund`,
          refundData,
          { headers: this.getHeaders(payload) }
        )
      );

      const result = response.data;

      return {
        success: result.status === 'SUCCESS',
        refundId: result.data?.refundId || refundRequestId,
        gatewayRefundId: result.data?.refundId || refundRequestId,
        status: result.status === 'SUCCESS' ? 'completed' : 'failed',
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
    // Binance Pay uses cryptocurrency wallets, no traditional payment methods
    return `binance_${Date.now()}`;
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      // Verify Binance Pay webhook signature
      if (signature) {
        const config = this.getConfig();
        const computedSignature = crypto
          .createHmac('sha512', config.apiSecret)
          .update(JSON.stringify(payload))
          .digest('hex')
          .toUpperCase();

        if (computedSignature !== signature) {
          throw new Error('Invalid webhook signature');
        }
      }

      const bizStatus = payload.bizStatus || payload.data?.bizStatus;
      const status = this.mapStatusToInternal(bizStatus);
      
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
        transactionId: payload.prepayId || payload.data?.prepayId,
        status,
        payload,
        timestamp: new Date(payload.bizIdStr || Date.now()),
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  // Extended methods

  async fetchPayment(prepayId: string): Promise<any> {
    try {
      const baseUrl = this.getBaseUrl();

      const queryData = { prepayId };
      const payload = JSON.stringify(queryData);

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/binancepay/openapi/v2/order/query`,
          queryData,
          { headers: this.getHeaders(payload) }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to fetch payment: ${this.extractErrorMessage(error)}`);
    }
  }

  async closeOrder(prepayId: string): Promise<any> {
    try {
      const baseUrl = this.getBaseUrl();

      const closeData = { prepayId };
      const payload = JSON.stringify(closeData);

      const response = await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/binancepay/openapi/order/close`,
          closeData,
          { headers: this.getHeaders(payload) }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to close order: ${this.extractErrorMessage(error)}`);
    }
  }

  private extractErrorMessage(error: any): string {
    if (error.response?.data) {
      const errorData = error.response.data;
      if (errorData.errorMessage) {
        return errorData.errorMessage;
      }
      if (errorData.code) {
        return `Error code: ${errorData.code}`;
      }
    }
    return error.message || 'Unknown error occurred';
  }
}
