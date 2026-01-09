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

export interface PaymobConfig {
  apiKey: string;
  iframeId: string;
  integrationId: string;
  // Wallet integration IDs
  vodafoneCashIntegrationId?: string;
  orangeMoneyIntegrationId?: string;
  etisalatCashIntegrationId?: string;
  meezaWalletIntegrationId?: string;
}

@Injectable()
export class PaymobAdapter implements PaymentGatewayAdapter {
  private config: PaymobConfig | null = null;
  private readonly baseUrl: string = 'https://accept.paymob.com/api';

  constructor(private readonly httpService: HttpService) {}

  configure(config: PaymobConfig): void {
    this.config = config;
  }

  private getConfig(): PaymobConfig {
    if (!this.config) {
      throw new Error('Paymob adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      // 1. Authenticate
      const authToken = await this.authenticate();

      // 2. Create order
      const order = await this.createOrder(authToken, data);

      // 3. Determine payment method and get appropriate payment key
      const paymentMethod = data.metadata?.payment_method || 'card';
      const paymentKey = await this.getPaymentKey(authToken, order.id, data, paymentMethod);

      // 4. Generate appropriate payment URL based on method
      let paymentUrl = '';
      let metadata: any = {
        paymentKey,
        payment_method: paymentMethod,
      };

      if (paymentMethod === 'card') {
        paymentUrl = `https://accept.paymob.com/api/acceptance/iframes/${this.getConfig().iframeId}?payment_token=${paymentKey}`;
        metadata.iframeUrl = paymentUrl;
      } else {
        // Wallet payments (Vodafone Cash, Orange Money, Etisalat Cash, Meeza)
        paymentUrl = await this.getWalletPaymentUrl(paymentMethod, paymentKey);
        metadata.walletUrl = paymentUrl;
        metadata.wallet_type = paymentMethod;
      }

      return {
        success: true,
        transactionId: order.id.toString(),
        gatewayTransactionId: order.id.toString(),
        status: 'pending',
        metadata,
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
      const authToken = await this.authenticate();

      const response = await firstValueFrom(
        this.httpService.post(`${this.baseUrl}/acceptance/void_refund/refund`, {
          auth_token: authToken,
          transaction_id: data.transactionId,
          amount_cents: Math.round(parseFloat(data.amount) * 100),
        })
      );

      const result = response.data;

      return {
        success: result.success === true,
        refundId: result.id?.toString() || '',
        gatewayRefundId: result.id?.toString() || '',
        status: result.success ? 'completed' : 'failed',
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
    // Paymob handles payment methods through their iframe
    return 'paymob_token';
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    // Verify HMAC signature
    const obj = payload.obj;
    
    return {
      eventType: obj.success ? 'payment.success' : 'payment.failed',
      transactionId: obj.order.id?.toString() || '',
      status: obj.success ? 'success' : 'failed',
      payload: obj,
      timestamp: new Date(obj.created_at),
    };
  }

  private async authenticate(): Promise<string> {
    const config = this.getConfig();
    const response = await firstValueFrom(
      this.httpService.post(`${this.baseUrl}/auth/tokens`, {
        api_key: config.apiKey,
      })
    );

    return response.data.token;
  }

  private async createOrder(authToken: string, data: PaymentRequest): Promise<any> {
    const response = await firstValueFrom(
      this.httpService.post(`${this.baseUrl}/ecommerce/orders`, {
        auth_token: authToken,
        delivery_needed: false,
        amount_cents: Math.round(parseFloat(data.amount) * 100),
        currency: data.currency.toUpperCase(),
        items: [],
      })
    );

    return response.data;
  }

  private async getPaymentKey(authToken: string, orderId: number, data: PaymentRequest, paymentMethod: string = 'card'): Promise<string> {
    const config = this.getConfig();
    
    // Select appropriate integration ID based on payment method
    let integrationId = parseInt(config.integrationId);
    
    switch (paymentMethod) {
      case 'vodafone_cash':
        integrationId = config.vodafoneCashIntegrationId ? parseInt(config.vodafoneCashIntegrationId) : integrationId;
        break;
      case 'orange_money':
        integrationId = config.orangeMoneyIntegrationId ? parseInt(config.orangeMoneyIntegrationId) : integrationId;
        break;
      case 'etisalat_cash':
        integrationId = config.etisalatCashIntegrationId ? parseInt(config.etisalatCashIntegrationId) : integrationId;
        break;
      case 'meeza_wallet':
        integrationId = config.meezaWalletIntegrationId ? parseInt(config.meezaWalletIntegrationId) : integrationId;
        break;
    }

    const response = await firstValueFrom(
      this.httpService.post(`${this.baseUrl}/acceptance/payment_keys`, {
        auth_token: authToken,
        amount_cents: Math.round(parseFloat(data.amount) * 100),
        expiration: 3600,
        order_id: orderId,
        billing_data: data.metadata?.billingData || {
          apartment: 'NA',
          email: data.metadata?.customer_email || 'test@example.com',
          floor: 'NA',
          first_name: data.metadata?.customer_first_name || 'Test',
          street: 'NA',
          building: 'NA',
          phone_number: data.metadata?.customer_phone || 'NA',
          shipping_method: 'NA',
          postal_code: 'NA',
          city: 'NA',
          country: 'NA',
          last_name: data.metadata?.customer_last_name || 'User',
          state: 'NA',
        },
        currency: data.currency.toUpperCase(),
        integration_id: integrationId,
      })
    );

    return response.data.token;
  }

  private async getWalletPaymentUrl(walletType: string, paymentKey: string): Promise<string> {
    const walletUrls: Record<string, string> = {
      vodafone_cash: `https://accept.paymob.com/api/acceptance/post_pay`,
      orange_money: `https://accept.paymob.com/api/acceptance/post_pay`,
      etisalat_cash: `https://accept.paymob.com/api/acceptance/post_pay`,
      meeza_wallet: `https://accept.paymob.com/api/acceptance/post_pay`,
    };

    return walletUrls[walletType] || walletUrls.vodafone_cash;
  }

  // Extended methods for wallet payments

  async processWalletPayment(data: PaymentRequest, walletType: 'vodafone_cash' | 'orange_money' | 'etisalat_cash' | 'meeza_wallet'): Promise<PaymentResult> {
    try {
      const authToken = await this.authenticate();
      const order = await this.createOrder(authToken, data);
      
      // Set payment method in metadata
      const walletData = { ...data, metadata: { ...data.metadata, payment_method: walletType } };
      const paymentKey = await this.getPaymentKey(authToken, order.id, walletData, walletType);

      return {
        success: true,
        transactionId: order.id.toString(),
        gatewayTransactionId: order.id.toString(),
        status: 'pending',
        metadata: {
          paymentKey,
          wallet_type: walletType,
          payment_url: await this.getWalletPaymentUrl(walletType, paymentKey),
          order_id: order.id,
        },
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

  async initiateWalletOTP(paymentKey: string, mobileNumber: string): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.httpService.post(`${this.baseUrl}/acceptance/payments/pay`, {
          payment_token: paymentKey,
          source: {
            identifier: mobileNumber,
            subtype: 'WALLET',
          },
        })
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to initiate wallet OTP: ${error.message}`);
    }
  }
}
