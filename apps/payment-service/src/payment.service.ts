import { Injectable } from '@nestjs/common';
import { eq, and, isNull } from 'drizzle-orm';
import { DatabaseService } from '@app/database';
import { transactions, paymentMethods, webhookEvents, webhookDeliveries, paymentGateways } from '@app/database';
import { generateReferenceId } from '@app/common';
import { GatewayConfigService } from './gateway-config.service';
import { StripeAdapter, StripeConfig } from './adapters/stripe.adapter';
import { PayPalAdapter, PayPalConfig } from './adapters/paypal.adapter';
import { PaymobAdapter, PaymobConfig } from './adapters/paymob.adapter';
import { FawryAdapter, FawryConfig } from './adapters/fawry.adapter';
import { MoyasarAdapter, MoyasarConfig } from './adapters/moyasar.adapter';
import { KashierAdapter, KashierConfig } from './adapters/kashier.adapter';
import { HyperPayAdapter, HyperPayConfig } from './adapters/hyperpay.adapter';
import { TapAdapter, TapConfig } from './adapters/tap.adapter';
import { ClickPayAdapter, ClickPayConfig } from './adapters/clickpay.adapter';
import { PaytabsAdapter, PaytabsConfig } from './adapters/paytabs.adapter';
import { ThawaniAdapter, ThawaniConfig } from './adapters/thawani.adapter';
import { TelrAdapter, TelrConfig } from './adapters/telr.adapter';
import { PaySkyAdapter, PaySkyConfig } from './adapters/paysky.adapter';
import { PrimePaymentsAdapter, PrimePaymentsConfig } from './adapters/prime-payments.adapter';
import { YallaPayAdapter, YallaPayConfig } from './adapters/yallapay.adapter';
import { NowPaymentsAdapter, NowPaymentsConfig } from './adapters/nowpayments.adapter';
import { BinanceAdapter, BinanceConfig } from './adapters/binance.adapter';
import { CoinPaymentsAdapter, CoinPaymentsConfig } from './adapters/coinpayments.adapter';
import { CryptomusAdapter, CryptomusConfig } from './adapters/cryptomus.adapter';
import { NowPaymentsInvoiceAdapter, NowPaymentsInvoiceConfig } from './adapters/nowpayments-invoice.adapter';
import { ChangellyAdapter, ChangellyConfig } from './adapters/changelly.adapter';
import { OpayAdapter, OpayConfig } from './adapters/opay.adapter';
import { BigPayAdapter, BigPayConfig } from './adapters/bigpay.adapter';
import { PaycecAdapter, PaycecConfig } from './adapters/paycec.adapter';
import { EnotAdapter, EnotConfig } from './adapters/enot.adapter';
import { OneLatAdapter, OneLatConfig } from './adapters/onelat.adapter';
import { PayrexxAdapter, PayrexxConfig } from './adapters/payrexx.adapter';
import { WiseAdapter, WiseConfig } from './adapters/wise.adapter';
import { PerfectMoneyAdapter, PerfectMoneyConfig } from './adapters/perfectmoney.adapter';
import { PayeerAdapter, PayeerConfig } from './adapters/payeer.adapter';
import { PaymentGatewayAdapter } from './adapters/payment-gateway.interface';

@Injectable()
export class PaymentService {
  private adapters: Map<string, PaymentGatewayAdapter>;

  constructor(
    private readonly db: DatabaseService,
    private readonly gatewayConfigService: GatewayConfigService,
    private readonly stripeAdapter: StripeAdapter,
    private readonly paypalAdapter: PayPalAdapter,
    private readonly paymobAdapter: PaymobAdapter,
    private readonly fawryAdapter: FawryAdapter,
    private readonly moyasarAdapter: MoyasarAdapter,
    private readonly kashierAdapter: KashierAdapter,
    private readonly hyperpayAdapter: HyperPayAdapter,
    private readonly tapAdapter: TapAdapter,
    private readonly clickpayAdapter: ClickPayAdapter,
    private readonly paytabsAdapter: PaytabsAdapter,
    private readonly thawaniAdapter: ThawaniAdapter,
    private readonly telrAdapter: TelrAdapter,
    private readonly payskyAdapter: PaySkyAdapter,
    private readonly primepaymentsAdapter: PrimePaymentsAdapter,
    private readonly yallapayAdapter: YallaPayAdapter,
    private readonly nowpaymentsAdapter: NowPaymentsAdapter,
    private readonly binanceAdapter: BinanceAdapter,
    private readonly coinpaymentsAdapter: CoinPaymentsAdapter,
    private readonly cryptomusAdapter: CryptomusAdapter,
    private readonly nowpaymentsinvoiceAdapter: NowPaymentsInvoiceAdapter,
    private readonly changellyAdapter: ChangellyAdapter,
    private readonly opayAdapter: OpayAdapter,
    private readonly bigpayAdapter: BigPayAdapter,
    private readonly paycecAdapter: PaycecAdapter,
    private readonly enotAdapter: EnotAdapter,
    private readonly onelatAdapter: OneLatAdapter,
    private readonly payrexxAdapter: PayrexxAdapter,
    private readonly wiseAdapter: WiseAdapter,
    private readonly perfectmoneyAdapter: PerfectMoneyAdapter,
    private readonly payeerAdapter: PayeerAdapter,
  ) {
    this.adapters = new Map<string, PaymentGatewayAdapter>([
      // Existing
      ['stripe', this.stripeAdapter],
      ['paypal', this.paypalAdapter],
      ['paymob', this.paymobAdapter],
      ['fawry', this.fawryAdapter],
      ['moyasar', this.moyasarAdapter],
      // Middle East & GCC
      ['kashier', this.kashierAdapter],
      ['hyperpay', this.hyperpayAdapter],
      ['tap', this.tapAdapter],
      ['clickpay', this.clickpayAdapter],
      ['paytabs', this.paytabsAdapter],
      ['thawani', this.thawaniAdapter],
      ['telr', this.telrAdapter],
      ['paysky', this.payskyAdapter],
      ['prime', this.primepaymentsAdapter],
      ['yallapay', this.yallapayAdapter],
      // Cryptocurrency
      ['nowpayments', this.nowpaymentsAdapter],
      ['binance', this.binanceAdapter],
      ['coinpayments', this.coinpaymentsAdapter],
      ['cryptomus', this.cryptomusAdapter],
      ['nowpayments-invoice', this.nowpaymentsinvoiceAdapter],
      ['changelly', this.changellyAdapter],
      // Regional
      ['opay', this.opayAdapter],
      ['bigpay', this.bigpayAdapter],
      ['paycec', this.paycecAdapter],
      ['enot', this.enotAdapter],
      ['onelat', this.onelatAdapter],
      // International & Digital Currency
      ['payrexx', this.payrexxAdapter],
      ['wise', this.wiseAdapter],
      ['perfectmoney', this.perfectmoneyAdapter],
      ['payeer', this.payeerAdapter],
    ]);
  }

  private async configureAdapter(
    gatewayCode: string,
    tenantId: number,
    environmentId: number,
  ): Promise<PaymentGatewayAdapter> {
    const adapter = this.adapters.get(gatewayCode);
    if (!adapter) {
      throw new Error(`Unsupported payment gateway: ${gatewayCode}`);
    }

    // Load configuration from database
    const gatewayConfig = await this.gatewayConfigService.getGatewayConfig(
      tenantId,
      environmentId,
      gatewayCode,
    );

    if (!gatewayConfig) {
      throw new Error(`Gateway ${gatewayCode} not configured for tenant ${tenantId} environment ${environmentId}`);
    }

    // Configure adapter based on gateway type
    switch (gatewayCode) {
      case 'stripe':
        (adapter as StripeAdapter).configure({
          secretKey: gatewayConfig.credentials.secret_key,
          webhookSecret: gatewayConfig.credentials.webhook_secret,
          apiVersion: gatewayConfig.credentials.api_version,
        } as StripeConfig);
        break;

      case 'paypal':
        (adapter as PayPalAdapter).configure({
          clientId: gatewayConfig.credentials.client_id,
          clientSecret: gatewayConfig.credentials.client_secret,
          mode: gatewayConfig.credentials.mode || 'sandbox',
        } as PayPalConfig);
        break;

      case 'paymob':
        (adapter as PaymobAdapter).configure({
          apiKey: gatewayConfig.credentials.api_key,
          iframeId: gatewayConfig.credentials.iframe_id,
          integrationId: gatewayConfig.credentials.integration_id,
        } as PaymobConfig);
        break;

      case 'fawry':
        (adapter as FawryAdapter).configure({
          merchantCode: gatewayConfig.credentials.merchant_code,
          securityKey: gatewayConfig.credentials.security_key,
          mode: gatewayConfig.credentials.mode || 'sandbox',
        } as FawryConfig);
        break;

      case 'moyasar':
        (adapter as MoyasarAdapter).configure({
          apiKey: gatewayConfig.credentials.api_key,
          publishableKey: gatewayConfig.credentials.publishable_key,
          mode: gatewayConfig.credentials.mode || 'test',
        } as MoyasarConfig);
        break;

      case 'kashier':
        (adapter as KashierAdapter).configure({
          apiKey: gatewayConfig.credentials.api_key,
          merchantId: gatewayConfig.credentials.merchant_id,
          mode: gatewayConfig.credentials.mode || 'test',
        } as KashierConfig);
        break;

      case 'hyperpay':
        (adapter as HyperPayAdapter).configure({
          entityId: gatewayConfig.credentials.entity_id,
          accessToken: gatewayConfig.credentials.access_token,
          mode: gatewayConfig.credentials.mode || 'test',
        } as HyperPayConfig);
        break;

      case 'tap':
        (adapter as TapAdapter).configure({
          secretKey: gatewayConfig.credentials.secret_key,
          mode: gatewayConfig.credentials.mode || 'test',
        } as TapConfig);
        break;

      case 'clickpay':
        (adapter as ClickPayAdapter).configure({
          profileId: gatewayConfig.credentials.profile_id,
          serverKey: gatewayConfig.credentials.server_key,
          mode: gatewayConfig.credentials.mode || 'test',
          region: gatewayConfig.credentials.region || 'SAU',
        } as ClickPayConfig);
        break;

      case 'paytabs':
        (adapter as PaytabsAdapter).configure({
          profileId: gatewayConfig.credentials.profile_id,
          serverKey: gatewayConfig.credentials.server_key,
          mode: gatewayConfig.credentials.mode || 'test',
          region: gatewayConfig.credentials.region || 'saudi',
        } as PaytabsConfig);
        break;

      case 'thawani':
        (adapter as ThawaniAdapter).configure({
          apiKey: gatewayConfig.credentials.api_key,
          publishableKey: gatewayConfig.credentials.publishable_key,
          mode: gatewayConfig.credentials.mode || 'test',
        } as ThawaniConfig);
        break;

      case 'telr':
        (adapter as TelrAdapter).configure({
          storeId: gatewayConfig.credentials.store_id,
          authKey: gatewayConfig.credentials.auth_key,
          mode: gatewayConfig.credentials.mode || 'test',
        } as TelrConfig);
        break;

      case 'paysky':
        (adapter as PaySkyAdapter).configure({
          merchantId: gatewayConfig.credentials.merchant_id,
          terminalId: gatewayConfig.credentials.terminal_id,
          secureKey: gatewayConfig.credentials.secure_key,
          mode: gatewayConfig.credentials.mode || 'test',
        } as PaySkyConfig);
        break;

      case 'prime':
        (adapter as PrimePaymentsAdapter).configure({
          apiKey: gatewayConfig.credentials.api_key,
          merchantId: gatewayConfig.credentials.merchant_id,
          mode: gatewayConfig.credentials.mode || 'test',
        } as PrimePaymentsConfig);
        break;

      case 'yallapay':
        (adapter as YallaPayAdapter).configure({
          apiKey: gatewayConfig.credentials.api_key,
          merchantId: gatewayConfig.credentials.merchant_id,
          mode: gatewayConfig.credentials.mode || 'test',
        } as YallaPayConfig);
        break;

      case 'nowpayments':
        (adapter as NowPaymentsAdapter).configure({
          apiKey: gatewayConfig.credentials.api_key,
          ipnSecret: gatewayConfig.credentials.ipn_secret,
          mode: gatewayConfig.credentials.mode || 'sandbox',
        } as NowPaymentsConfig);
        break;

      case 'binance':
        (adapter as BinanceAdapter).configure({
          apiKey: gatewayConfig.credentials.api_key,
          apiSecret: gatewayConfig.credentials.api_secret,
          merchantId: gatewayConfig.credentials.merchant_id,
          mode: gatewayConfig.credentials.mode || 'test',
        } as BinanceConfig);
        break;

      case 'coinpayments':
        (adapter as CoinPaymentsAdapter).configure({
          merchantId: gatewayConfig.credentials.merchant_id,
          ipnSecret: gatewayConfig.credentials.ipn_secret,
          publicKey: gatewayConfig.credentials.public_key,
          privateKey: gatewayConfig.credentials.private_key,
          mode: gatewayConfig.credentials.mode || 'test',
        } as CoinPaymentsConfig);
        break;

      case 'cryptomus':
        (adapter as CryptomusAdapter).configure({
          merchantUuid: gatewayConfig.credentials.merchant_uuid,
          apiKey: gatewayConfig.credentials.api_key,
          mode: gatewayConfig.credentials.mode || 'test',
        } as CryptomusConfig);
        break;

      case 'nowpayments-invoice':
        (adapter as NowPaymentsInvoiceAdapter).configure({
          apiKey: gatewayConfig.credentials.api_key,
          ipnSecret: gatewayConfig.credentials.ipn_secret,
          mode: gatewayConfig.credentials.mode || 'sandbox',
        } as NowPaymentsInvoiceConfig);
        break;

      case 'changelly':
        (adapter as ChangellyAdapter).configure({
          apiKey: gatewayConfig.credentials.api_key,
          apiSecret: gatewayConfig.credentials.api_secret,
          mode: gatewayConfig.credentials.mode || 'test',
        } as ChangellyConfig);
        break;

      case 'opay':
        (adapter as OpayAdapter).configure({
          merchantId: gatewayConfig.credentials.merchant_id,
          publicKey: gatewayConfig.credentials.public_key,
          privateKey: gatewayConfig.credentials.private_key,
          mode: gatewayConfig.credentials.mode || 'test',
        } as OpayConfig);
        break;

      case 'bigpay':
        (adapter as BigPayAdapter).configure({
          apiKey: gatewayConfig.credentials.api_key,
          merchantId: gatewayConfig.credentials.merchant_id,
          mode: gatewayConfig.credentials.mode || 'test',
        } as BigPayConfig);
        break;

      case 'paycec':
        (adapter as PaycecAdapter).configure({
          merchantId: gatewayConfig.credentials.merchant_id,
          accessKey: gatewayConfig.credentials.access_key,
          secretKey: gatewayConfig.credentials.secret_key,
          mode: gatewayConfig.credentials.mode || 'test',
        } as PaycecConfig);
        break;

      case 'enot':
        (adapter as EnotAdapter).configure({
          shopId: gatewayConfig.credentials.shop_id,
          secretKey: gatewayConfig.credentials.secret_key,
          secretKey2: gatewayConfig.credentials.secret_key_2,
          mode: gatewayConfig.credentials.mode || 'test',
        } as EnotConfig);
        break;

      case 'onelat':
        (adapter as OneLatAdapter).configure({
          apiKey: gatewayConfig.credentials.api_key,
          merchantId: gatewayConfig.credentials.merchant_id,
          mode: gatewayConfig.credentials.mode || 'test',
        } as OneLatConfig);
        break;

      case 'payrexx':
        (adapter as PayrexxAdapter).configure({
          instance: gatewayConfig.credentials.instance,
          apiKey: gatewayConfig.credentials.api_key,
          mode: gatewayConfig.credentials.mode || 'test',
        } as PayrexxConfig);
        break;

      case 'wise':
        (adapter as WiseAdapter).configure({
          apiToken: gatewayConfig.credentials.api_token,
          profileId: gatewayConfig.credentials.profile_id,
          mode: gatewayConfig.credentials.mode || 'test',
        } as WiseConfig);
        break;

      case 'perfectmoney':
        (adapter as PerfectMoneyAdapter).configure({
          payeeAccount: gatewayConfig.credentials.payee_account,
          payeeName: gatewayConfig.credentials.payee_name,
          alternatePassphrase: gatewayConfig.credentials.alternate_passphrase,
          mode: gatewayConfig.credentials.mode || 'test',
        } as PerfectMoneyConfig);
        break;

      case 'payeer':
        (adapter as PayeerAdapter).configure({
          merchantId: gatewayConfig.credentials.merchant_id,
          secretKey: gatewayConfig.credentials.secret_key,
          apiId: gatewayConfig.credentials.api_id,
          apiPassword: gatewayConfig.credentials.api_password,
          mode: gatewayConfig.credentials.mode || 'test',
        } as PayeerConfig);
        break;
    }

    return adapter;
  }

  async processPayment(data: any) {
    try {
      // Configure and get gateway adapter
      const adapter = await this.configureAdapter(
        data.gateway_code,
        data.tenant_id,
        data.environment_id || 1,
      );

      // Process payment through gateway
      const result = await adapter.processPayment({
        amount: data.amount,
        currency: data.currency_code,
        customerId: data.customer_gateway_id,
        paymentMethodId: data.payment_method_id,
        description: data.description,
        metadata: data.metadata ? JSON.parse(data.metadata) : {},
      });

      // Create transaction record
      const [transaction] = await this.db.db.insert(transactions).values({
        tenantId: data.tenant_id,
        customerId: data.customer_id,
        subscriptionId: data.subscription_id,
        invoiceId: data.invoice_id,
        paymentGatewayId: data.payment_gateway_id,
        paymentMethodId: data.payment_method_db_id,
        statusId: result.success ? 2 : 3, // completed or failed
        currencyId: data.currency_id,
        amount: data.amount,
        fee: '0',
        netAmount: data.amount,
        gatewayTransactionId: result.gatewayTransactionId,
        description: data.description,
        processedAt: result.success ? new Date() : null,
        metadata: result.metadata || (data.metadata ? JSON.parse(data.metadata) : null),
        createdBy: data.created_by,
      }).returning();

      return this.formatTransaction(transaction);
    } catch (error: any) {
      throw new Error(`Payment processing failed: ${error.message}`);
    }
  }

  async refundPayment(data: any) {
    try {
      // Get original transaction
      const [originalTransaction] = await this.db.db
        .select()
        .from(transactions)
        .where(
          and(
            eq(transactions.id, data.transaction_id),
            eq(transactions.tenantId, data.tenant_id),
            isNull(transactions.deletedAt)
          )
        )
        .limit(1);

      if (!originalTransaction) {
        throw new Error('Transaction not found');
      }

      // Get gateway info to determine code
      const [gateway] = await this.db.db
        .select()
        .from(paymentGateways)
        .where(eq(paymentGateways.id, originalTransaction.paymentGatewayId))
        .limit(1);

      if (!gateway) {
        throw new Error('Payment gateway not found');
      }

      // Configure and get gateway adapter
      const adapter = await this.configureAdapter(
        gateway.name, // Use name as gateway code
        data.tenant_id,
        gateway.environmentId || 1,
      );

      // Process refund
      const result = await adapter.refundPayment({
        transactionId: originalTransaction.gatewayTransactionId || '',
        amount: data.amount,
        reason: data.reason,
      });

      // Create refund transaction
      const [refundTransaction] = await this.db.db.insert(transactions).values({
        tenantId: data.tenant_id,
        customerId: originalTransaction.customerId,
        paymentGatewayId: originalTransaction.paymentGatewayId,
        statusId: result.success ? 2 : 3,
        currencyId: originalTransaction.currencyId,
        amount: data.amount,
        fee: '0',
        netAmount: data.amount,
        gatewayTransactionId: result.gatewayRefundId,
        description: data.reason,
        processedAt: result.success ? new Date() : null,
        metadata: { originalTransactionId: data.transaction_id, refundId: result.refundId },
        createdBy: data.created_by,
      }).returning();

      return this.formatTransaction(refundTransaction);
    } catch (error: any) {
      throw new Error(`Refund processing failed: ${error.message}`);
    }
  }

  async getTransaction(data: any) {
    let condition;
    
    if (data.id) {
      condition = eq(transactions.id, data.id);
    } else if (data.uuid) {
      condition = eq(transactions.uuid, data.uuid);
    } else if (data.gateway_transaction_id) {
      condition = eq(transactions.gatewayTransactionId, data.gateway_transaction_id);
    } else {
      throw new Error('Transaction identifier required (id, uuid, or gateway_transaction_id)');
    }

    const [transaction] = await this.db.db
      .select()
      .from(transactions)
      .where(
        and(
          condition,
          eq(transactions.tenantId, data.tenant_id),
          isNull(transactions.deletedAt)
        )
      )
      .limit(1);

    if (!transaction) {
      throw new Error('Transaction not found');
    }

    return this.formatTransaction(transaction);
  }

  async listTransactions(data: any) {
    const page = data.page || 1;
    const limit = data.limit || 10;
    const offset = (page - 1) * limit;

    const conditions = [
      eq(transactions.tenantId, data.tenant_id),
      isNull(transactions.deletedAt),
    ];

    if (data.customer_id) {
      conditions.push(eq(transactions.customerId, data.customer_id));
    }

    if (data.subscription_id) {
      conditions.push(eq(transactions.subscriptionId, data.subscription_id));
    }

    if (data.status_id) {
      conditions.push(eq(transactions.statusId, data.status_id));
    }

    const transactionList = await this.db.db
      .select()
      .from(transactions)
      .where(and(...conditions))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await this.db.db
      .select({ count: transactions.id })
      .from(transactions)
      .where(and(...conditions));

    return {
      transactions: transactionList.map(t => this.formatTransaction(t)),
      total: count || 0,
      page,
      limit,
    };
  }

  async createPaymentMethod(data: any) {
    try {
      // Configure and get gateway adapter
      const adapter = await this.configureAdapter(
        data.gateway_code,
        data.tenant_id,
        data.environment_id || 1,
      );

      const gatewayMethodId = await adapter.createPaymentMethod({
        customerId: data.customer_gateway_id,
        type: data.type,
        token: data.token,
        billingDetails: data.billing_details ? JSON.parse(data.billing_details) : undefined,
      });

      const [paymentMethod] = await this.db.db.insert(paymentMethods).values({
        tenantId: data.tenant_id,
        customerId: data.customer_id,
        paymentGatewayId: data.payment_gateway_id,
        typeId: data.type_id,
        gatewayMethodId,
        lastFourDigits: data.last_four_digits,
        expiryMonth: data.expiry_month,
        expiryYear: data.expiry_year,
        isDefault: data.is_default || false,
        active: true,
        metadata: data.metadata ? JSON.parse(data.metadata) : null,
        createdBy: data.created_by,
      }).returning();

      return this.formatPaymentMethod(paymentMethod);
    } catch (error: any) {
      throw new Error(`Failed to create payment method: ${error.message}`);
    }
  }

  async listPaymentMethods(data: any) {
    const conditions = [
      eq(paymentMethods.customerId, data.customer_id),
      isNull(paymentMethods.deletedAt),
    ];

    if (data.active_only) {
      conditions.push(eq(paymentMethods.active, true));
    }

    const methodList = await this.db.db
      .select()
      .from(paymentMethods)
      .where(and(...conditions));

    return {
      payment_methods: methodList.map(m => this.formatPaymentMethod(m)),
      total: methodList.length,
    };
  }

  async handleWebhook(data: any) {
    try {
      // Configure and get gateway adapter
      const adapter = await this.configureAdapter(
        data.gateway_code,
        data.tenant_id,
        data.environment_id || 1,
      );

      const webhookEvent = await adapter.handleWebhook(
        JSON.parse(data.payload),
        data.signature
      );

      // Create webhook event record
      // Map event type to lookup ID (this would need to be looked up from database)
      // For now, using a default event type ID - this should be looked up properly
      const eventTypeId = 1; // TODO: Lookup event type ID from lookups table

      const [event] = await this.db.db.insert(webhookEvents).values({
        tenantId: data.tenant_id,
        eventTypeId: eventTypeId,
        resourceType: 'transaction',
        resourceId: webhookEvent.transactionId ? parseInt(webhookEvent.transactionId) : null,
        payload: webhookEvent.payload,
        createdBy: 'system',
      }).returning();

      return {
        id: event.id,
        uuid: event.uuid,
        event_type: webhookEvent.eventType,
        status: webhookEvent.status,
        processed_at: event.createdAt?.toISOString() || '',
      };
    } catch (error: any) {
      throw new Error(`Webhook handling failed: ${error.message}`);
    }
  }

  private formatTransaction(transaction: any) {
    return {
      id: transaction.id,
      uuid: transaction.uuid,
      tenant_id: transaction.tenantId,
      customer_id: transaction.customerId || 0,
      subscription_id: transaction.subscriptionId || 0,
      invoice_id: transaction.invoiceId || 0,
      payment_gateway_id: transaction.paymentGatewayId || 0,
      payment_method_id: transaction.paymentMethodId || 0,
      transaction_type_id: transaction.transactionTypeId,
      status_id: transaction.statusId,
      currency_id: transaction.currencyId,
      amount: transaction.amount,
      fee: transaction.fee,
      net_amount: transaction.netAmount,
      gateway_transaction_id: transaction.gatewayTransactionId || '',
      reference_id: transaction.uuid, // Use uuid as reference
      description: transaction.description || '',
      processed_at: transaction.processedAt?.toISOString() || '',
      created_at: transaction.createdAt?.toISOString() || '',
    };
  }

  private formatPaymentMethod(method: any) {
    return {
      id: method.id,
      uuid: method.uuid,
      tenant_id: method.tenantId,
      customer_id: method.customerId,
      payment_gateway_id: method.paymentGatewayId,
      type_id: method.typeId,
      gateway_method_id: method.gatewayMethodId,
      last_four_digits: method.lastFourDigits || '',
      expiry_month: method.expiryMonth || '',
      expiry_year: method.expiryYear || '',
      is_default: method.isDefault,
      active: method.active,
      created_at: method.createdAt?.toISOString() || '',
    };
  }
}
