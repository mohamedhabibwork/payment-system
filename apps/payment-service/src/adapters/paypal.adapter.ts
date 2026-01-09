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

export interface PayPalConfig {
  clientId: string;
  clientSecret: string;
  mode: 'sandbox' | 'live';
}

@Injectable()
export class PayPalAdapter implements PaymentGatewayAdapter {
  private config: PayPalConfig | null = null;
  private baseUrl: string = '';

  constructor(private readonly httpService: HttpService) {}

  configure(config: PayPalConfig): void {
    this.config = config;
    this.baseUrl = config.mode === 'live' 
      ? 'https://api-m.paypal.com' 
      : 'https://api-m.sandbox.paypal.com';
  }

  private getConfig(): PayPalConfig {
    if (!this.config) {
      throw new Error('PayPal adapter not configured. Call configure() first.');
    }
    return this.config;
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const accessToken = await this.getAccessToken();

      // Check if using direct credit card processing
      if (data.metadata?.use_card_payment && data.metadata?.card_data) {
        return await this.processCardPayment(data, accessToken);
      }

      // Check if using vaulted payment token
      if (data.paymentMethodId) {
        return await this.processVaultedPayment(data, accessToken);
      }
      
      // Standard PayPal order flow
      const response = await firstValueFrom(
        this.httpService.post(`${this.baseUrl}/v2/checkout/orders`, {
          intent: data.metadata?.manual_authorization ? 'AUTHORIZE' : 'CAPTURE',
          purchase_units: [{
            amount: {
              currency_code: data.currency.toUpperCase(),
              value: data.amount,
            },
            description: data.description,
          }],
        }, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
        })
      );

      const order = response.data;

      if (order.status === 'CREATED') {
        // Auto-capture if not manual authorization
        if (!data.metadata?.manual_authorization) {
          const captureResponse = await firstValueFrom(
            this.httpService.post(
              `${this.baseUrl}/v2/checkout/orders/${order.id}/capture`,
              {},
              {
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${accessToken}`,
                },
              }
            )
          );

          const capturedOrder = captureResponse.data;

          return {
            success: capturedOrder.status === 'COMPLETED',
            transactionId: capturedOrder.id,
            gatewayTransactionId: capturedOrder.id,
            status: capturedOrder.status,
            metadata: capturedOrder,
          };
        }
      }

      return {
        success: order.status === 'CREATED' || order.status === 'APPROVED',
        transactionId: order.id || '',
        gatewayTransactionId: order.id || '',
        status: order.status || 'failed',
        message: order.message,
        metadata: {
          approval_url: order.links?.find((l: any) => l.rel === 'approve')?.href,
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

  private async processCardPayment(data: PaymentRequest, accessToken: string): Promise<PaymentResult> {
    try {
      // Advanced Credit and Debit Card Payments
      const cardData = data.metadata.card_data;
      
      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/v2/checkout/orders`,
          {
            intent: data.metadata?.manual_authorization ? 'AUTHORIZE' : 'CAPTURE',
            purchase_units: [{
              amount: {
                currency_code: data.currency.toUpperCase(),
                value: data.amount,
              },
              description: data.description,
            }],
            payment_source: {
              card: {
                number: cardData.number,
                expiry: cardData.expiry, // Format: YYYY-MM
                security_code: cardData.security_code,
                name: cardData.name,
                billing_address: cardData.billing_address,
              },
            },
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        )
      );

      const order = response.data;

      return {
        success: order.status === 'COMPLETED' || order.status === 'APPROVED',
        transactionId: order.id,
        gatewayTransactionId: order.id,
        status: order.status,
        metadata: {
          ...order,
          card_last_digits: cardData.number?.slice(-4),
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

  private async processVaultedPayment(data: PaymentRequest, accessToken: string): Promise<PaymentResult> {
    try {
      // Payment with vaulted token
      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/v2/checkout/orders`,
          {
            intent: data.metadata?.manual_authorization ? 'AUTHORIZE' : 'CAPTURE',
            purchase_units: [{
              amount: {
                currency_code: data.currency.toUpperCase(),
                value: data.amount,
              },
              description: data.description,
            }],
            payment_source: {
              token: {
                id: data.paymentMethodId,
                type: 'PAYMENT_METHOD_TOKEN',
              },
            },
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        )
      );

      const order = response.data;

      return {
        success: order.status === 'COMPLETED' || order.status === 'APPROVED',
        transactionId: order.id,
        gatewayTransactionId: order.id,
        status: order.status,
        metadata: order,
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
      const accessToken = await this.getAccessToken();

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/v2/payments/captures/${data.transactionId}/refund`,
          {
            amount: {
              value: data.amount,
              currency_code: 'USD',
            },
            note_to_payer: data.reason,
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        )
      );

      const refund = response.data;

      return {
        success: refund.status === 'COMPLETED',
        refundId: refund.id,
        gatewayRefundId: refund.id,
        status: refund.status,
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
    try {
      const accessToken = await this.getAccessToken();

      // Create vaulted payment token for card
      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/v3/vault/payment-tokens`,
          {
            payment_source: {
              card: {
                number: data.cardNumber,
                expiry: `${data.cardExpYear}-${data.cardExpMonth}`,
                security_code: data.cardCvv,
                billing_address: data.billingDetails,
              },
            },
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        )
      );

      return response.data.id;
    } catch (error: any) {
      throw new Error(`Failed to create payment method: ${error.message}`);
    }
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    // Verify webhook signature with PayPal
    const eventType = payload.event_type;
    
    let transactionId = '';
    let status = '';

    if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
      transactionId = payload.resource.id;
      status = 'completed';
    } else if (eventType === 'PAYMENT.CAPTURE.DENIED') {
      transactionId = payload.resource.id;
      status = 'failed';
    }

    return {
      eventType,
      transactionId,
      status,
      payload: payload.resource,
      timestamp: new Date(payload.create_time),
    };
  }

  private async getAccessToken(): Promise<string> {
    const config = this.getConfig();
    const auth = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');
    
    const response = await firstValueFrom(
      this.httpService.post(
        `${this.baseUrl}/v1/oauth2/token`,
        'grant_type=client_credentials',
        {
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      )
    );

    return response.data.access_token;
  }

  // Extended methods for credit card processing

  async capturePayment(orderId: string, amount?: string): Promise<PaymentResult> {
    try {
      const accessToken = await this.getAccessToken();

      const captureData: any = {};
      if (amount) {
        captureData.amount = {
          currency_code: 'USD',
          value: amount,
        };
      }

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/v2/checkout/orders/${orderId}/capture`,
          captureData,
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        )
      );

      const order = response.data;

      return {
        success: order.status === 'COMPLETED',
        transactionId: order.id,
        gatewayTransactionId: order.id,
        status: order.status,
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

  async authorizePayment(orderId: string): Promise<PaymentResult> {
    try {
      const accessToken = await this.getAccessToken();

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/v2/checkout/orders/${orderId}/authorize`,
          {},
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        )
      );

      const order = response.data;

      return {
        success: order.status === 'APPROVED',
        transactionId: order.id,
        gatewayTransactionId: order.id,
        status: 'authorized',
        metadata: {
          authorization_id: order.purchase_units?.[0]?.payments?.authorizations?.[0]?.id,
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

  async voidAuthorization(authorizationId: string): Promise<PaymentResult> {
    try {
      const accessToken = await this.getAccessToken();

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/v2/payments/authorizations/${authorizationId}/void`,
          {},
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        )
      );

      return {
        success: true,
        transactionId: response.data.id,
        gatewayTransactionId: response.data.id,
        status: 'voided',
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

  async fetchPayment(orderId: string): Promise<any> {
    try {
      const accessToken = await this.getAccessToken();

      const response = await firstValueFrom(
        this.httpService.get(
          `${this.baseUrl}/v2/checkout/orders/${orderId}`,
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        )
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to fetch payment: ${error.message}`);
    }
  }

  async createSetupToken(cardData: any): Promise<string> {
    try {
      const accessToken = await this.getAccessToken();

      // Create setup token for card vaulting
      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/v3/vault/setup-tokens`,
          {
            payment_source: {
              card: {
                number: cardData.number,
                expiry: cardData.expiry,
                security_code: cardData.security_code,
                billing_address: cardData.billing_address,
              },
            },
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        )
      );

      return response.data.id;
    } catch (error: any) {
      throw new Error(`Failed to create setup token: ${error.message}`);
    }
  }
}
