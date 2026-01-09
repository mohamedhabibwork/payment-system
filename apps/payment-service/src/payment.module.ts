import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { AppConfigModule } from '@app/config';
import { DatabaseModule } from '@app/database';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';
import { GatewayConfigService } from './gateway-config.service';
import { StripeAdapter } from './adapters/stripe.adapter';
import { PayPalAdapter } from './adapters/paypal.adapter';
import { PaymobAdapter } from './adapters/paymob.adapter';
import { FawryAdapter } from './adapters/fawry.adapter';
import { MoyasarAdapter } from './adapters/moyasar.adapter';
// Middle East & GCC Gateways
import { KashierAdapter } from './adapters/kashier.adapter';
import { HyperPayAdapter } from './adapters/hyperpay.adapter';
import { TapAdapter } from './adapters/tap.adapter';
import { ClickPayAdapter } from './adapters/clickpay.adapter';
import { PaytabsAdapter } from './adapters/paytabs.adapter';
import { ThawaniAdapter } from './adapters/thawani.adapter';
import { TelrAdapter } from './adapters/telr.adapter';
import { PaySkyAdapter } from './adapters/paysky.adapter';
import { PrimePaymentsAdapter } from './adapters/prime-payments.adapter';
import { YallaPayAdapter } from './adapters/yallapay.adapter';
// Cryptocurrency Gateways
import { NowPaymentsAdapter } from './adapters/nowpayments.adapter';
import { BinanceAdapter } from './adapters/binance.adapter';
import { CoinPaymentsAdapter } from './adapters/coinpayments.adapter';
import { CryptomusAdapter } from './adapters/cryptomus.adapter';
import { NowPaymentsInvoiceAdapter } from './adapters/nowpayments-invoice.adapter';
import { ChangellyAdapter } from './adapters/changelly.adapter';
// Regional Gateways
import { OpayAdapter } from './adapters/opay.adapter';
import { BigPayAdapter } from './adapters/bigpay.adapter';
import { PaycecAdapter } from './adapters/paycec.adapter';
import { EnotAdapter } from './adapters/enot.adapter';
import { OneLatAdapter } from './adapters/onelat.adapter';
// International & Digital Currency
import { PayrexxAdapter } from './adapters/payrexx.adapter';
import { WiseAdapter } from './adapters/wise.adapter';
import { PerfectMoneyAdapter } from './adapters/perfectmoney.adapter';
import { PayeerAdapter } from './adapters/payeer.adapter';

@Module({
  imports: [
    HttpModule.register({
      timeout: 30000,
      maxRedirects: 5,
    }),
    AppConfigModule,
    DatabaseModule,
  ],
  controllers: [PaymentController],
  providers: [
    PaymentService,
    GatewayConfigService,
    // Existing Adapters
    StripeAdapter,
    PayPalAdapter,
    PaymobAdapter,
    FawryAdapter,
    MoyasarAdapter,
    // Middle East & GCC Gateways
    KashierAdapter,
    HyperPayAdapter,
    TapAdapter,
    ClickPayAdapter,
    PaytabsAdapter,
    ThawaniAdapter,
    TelrAdapter,
    PaySkyAdapter,
    PrimePaymentsAdapter,
    YallaPayAdapter,
    // Cryptocurrency Gateways
    NowPaymentsAdapter,
    BinanceAdapter,
    CoinPaymentsAdapter,
    CryptomusAdapter,
    NowPaymentsInvoiceAdapter,
    ChangellyAdapter,
    // Regional Gateways
    OpayAdapter,
    BigPayAdapter,
    PaycecAdapter,
    EnotAdapter,
    OneLatAdapter,
    // International & Digital Currency
    PayrexxAdapter,
    WiseAdapter,
    PerfectMoneyAdapter,
    PayeerAdapter,
  ],
})
export class PaymentModule {}
