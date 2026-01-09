import { Injectable } from '@nestjs/common';
import Stripe from 'stripe';
import {
  PaymentGatewayAdapter,
  PaymentRequest,
  PaymentResult,
  RefundRequest,
  RefundResult,
  PaymentMethodData,
  WebhookEvent,
} from './payment-gateway.interface';

export interface StripeConfig {
  secretKey: string;
  webhookSecret: string;
  apiVersion?: string;
}

@Injectable()
export class StripeAdapter implements PaymentGatewayAdapter {
  private stripe: Stripe | null = null;
  private config: StripeConfig | null = null;

  configure(config: StripeConfig): void {
    this.config = config;
    this.stripe = new Stripe(config.secretKey, {
      apiVersion: (config.apiVersion as any) || '2024-12-18.acacia',
    });
  }

  private getStripe(): Stripe {
    if (!this.stripe || !this.config) {
      throw new Error('Stripe adapter not configured. Call configure() first.');
    }
    return this.stripe;
  }

  async processPayment(data: PaymentRequest): Promise<PaymentResult> {
    try {
      const stripe = this.getStripe();
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(parseFloat(data.amount) * 100), // Convert to cents
        currency: data.currency.toLowerCase(),
        customer: data.customerId,
        payment_method: data.paymentMethodId,
        confirm: true,
        description: data.description,
        metadata: data.metadata || {},
        automatic_payment_methods: data.paymentMethodId ? undefined : { enabled: true },
      });

      return {
        success: paymentIntent.status === 'succeeded',
        transactionId: paymentIntent.id,
        gatewayTransactionId: paymentIntent.id,
        status: paymentIntent.status,
        metadata: {
          clientSecret: paymentIntent.client_secret,
          status: paymentIntent.status,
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

  async refundPayment(data: RefundRequest): Promise<RefundResult> {
    try {
      const stripe = this.getStripe();
      const refund = await stripe.refunds.create({
        payment_intent: data.transactionId,
        amount: Math.round(parseFloat(data.amount) * 100),
        reason: data.reason as any,
      });

      return {
        success: refund.status === 'succeeded',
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
      const stripe = this.getStripe();
      const paymentMethod = await stripe.paymentMethods.create({
        type: 'card',
        card: {
          token: data.token,
        },
        billing_details: data.billingDetails,
      });

      // Attach to customer if provided
      if (data.customerId) {
        await stripe.paymentMethods.attach(paymentMethod.id, {
          customer: data.customerId,
        });
      }

      return paymentMethod.id;
    } catch (error: any) {
      throw new Error(`Failed to create payment method: ${error.message}`);
    }
  }

  async handleWebhook(payload: any, signature?: string): Promise<WebhookEvent> {
    try {
      if (!this.config?.webhookSecret) {
        throw new Error('Webhook secret not configured');
      }
      const stripe = this.getStripe();
      const event = stripe.webhooks.constructEvent(
        payload,
        signature || '',
        this.config.webhookSecret
      );

      let transactionId = '';
      let status = '';

      switch (event.type) {
        case 'payment_intent.succeeded':
          transactionId = event.data.object.id;
          status = 'succeeded';
          break;
        case 'payment_intent.payment_failed':
          transactionId = event.data.object.id;
          status = 'failed';
          break;
        case 'charge.refunded':
          transactionId = event.data.object.payment_intent as string;
          status = 'refunded';
          break;
        default:
          status = 'unknown';
      }

      return {
        eventType: event.type,
        transactionId,
        status,
        payload: event.data.object as any,
        timestamp: new Date(event.created * 1000),
      };
    } catch (error: any) {
      throw new Error(`Webhook validation failed: ${error.message}`);
    }
  }
}
