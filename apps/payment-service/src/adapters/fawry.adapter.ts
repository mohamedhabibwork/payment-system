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

export interface FawryConfig {
  merchantCode: string;
  securityKey: string;
  mode: 'sandbox' | 'live';
}

@Injectable()
export class FawryAdapter implements PaymentGatewayAdapter {
  private config: FawryConfig | null = null;
  private baseUrl: string = '';

  constructor(private readonly httpService: HttpService) {}

  configure(config: FawryConfig): void {
    this.config = config;
    this.baseUrl = config.mode === 'live'
      ? 'https://www.atfawry.com/fawrypay-api/api'
      : 'https://atfawry.fawrystaging.com/fawrypay-api/api';
  }

  private getConfig(): FawryConfig {
    if (!this.config) {
      throw new Error('Fawry adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const config = this.getConfig();
      const merchantRefNum = `REF_${Date.now()}`;
      const amount = parseFloat(data.amount);
      
      // Generate signature
      const signature = this.generateSignature(merchantRefNum, amount);

      const response = await firstValueFrom(
        this.httpService.post(`${this.baseUrl}/payments/charge`, {
          merchantCode: config.merchantCode,
          merchantRefNum,
          customerMobile: data.metadata?.customerMobile || '01000000000',
          customerEmail: data.metadata?.customerEmail || 'test@example.com',
          customerName: data.metadata?.customerName || 'Test User',
          paymentMethod: 'CARD',
          amount: amount.toFixed(2),
          currencyCode: data.currency.toUpperCase(),
          language: 'en',
          chargeItems: [{
            itemId: 'item1',
            description: data.description || 'Payment',
            price: amount.toFixed(2),
            quantity: 1,
          }],
          signature,
        })
      );

      const result = response.data;

      return {
        success: result.statusCode === 200,
        transactionId: merchantRefNum,
        gatewayTransactionId: result.referenceNumber || '',
        status: result.paymentStatus || 'pending',
        metadata: result,
      };
    } catch (error: any) {
      return {
        success: false,
        transactionId: '',
        gatewayTransactionId: '',
        status: 'failed',
        message: error.message,
      };
    }
  }

  async refundPayment(data: RefundRequest): Promise<RefundResult> {
    try {
      const config = this.getConfig();
      const refundAmount = parseFloat(data.amount);
      const signature = this.generateRefundSignature(data.transactionId, refundAmount);

      const response = await firstValueFrom(
        this.httpService.post(`${this.baseUrl}/payments/refund`, {
          merchantCode: config.merchantCode,
          referenceNumber: data.transactionId,
          refundAmount: refundAmount.toFixed(2),
          reason: data.reason || 'Customer request',
          signature,
        })
      );

      const result = response.data;

      return {
        success: result.statusCode === 200,
        refundId: result.referenceNumber || '',
        gatewayRefundId: result.referenceNumber || '',
        status: result.statusCode === 200 ? 'completed' : 'failed',
      };
    } catch (error: any) {
      return {
        success: false,
        refundId: '',
        gatewayRefundId: '',
        status: 'failed',
        message: error.message,
      };
    }
  }

  async createPaymentMethod(data: PaymentMethodData): Promise<string> {
    // Fawry handles payment through their system
    return 'fawry_token';
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    // Verify signature
    const expectedSignature = this.generateWebhookSignature(payload);
    
    if (signature !== expectedSignature) {
      throw new Error('Invalid webhook signature');
    }

    return {
      eventType: payload.orderStatus === 'PAID' ? 'payment.success' : 'payment.failed',
      transactionId: payload.merchantRefNumber,
      status: payload.orderStatus,
      payload,
      timestamp: new Date(payload.paymentTime || Date.now()),
    };
  }

  private generateSignature(merchantRefNum: string, amount: number): string {
    const config = this.getConfig();
    const signatureString = `${config.merchantCode}${merchantRefNum}${amount.toFixed(2)}${config.securityKey}`;
    return crypto.createHash('sha256').update(signatureString).digest('hex');
  }

  private generateRefundSignature(referenceNumber: string, amount: number): string {
    const config = this.getConfig();
    const signatureString = `${config.merchantCode}${referenceNumber}${amount.toFixed(2)}${config.securityKey}`;
    return crypto.createHash('sha256').update(signatureString).digest('hex');
  }

  private generateWebhookSignature(payload: any): string {
    const config = this.getConfig();
    const signatureString = `${config.merchantCode}${payload.merchantRefNumber}${payload.amount}${config.securityKey}`;
    return crypto.createHash('sha256').update(signatureString).digest('hex');
  }
}
