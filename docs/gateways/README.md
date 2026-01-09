# Payment Gateway Documentation

Individual integration guides for each supported payment gateway.

## Middle East & GCC Gateways

1. [Moyasar](moyasar.md) - Saudi Arabia - Cards, Apple Pay, STC Pay, Invoices
2. [Kashier](kashier.md) - Egypt - Cards, wallets, installments
3. [HyperPay](hyperpay.md) - Middle East - Multi-brand aggregator
4. [Tap](tap.md) - GCC - Cards, Apple Pay, Knet, Mada
5. [ClickPay](clickpay.md) - Saudi Arabia/GCC - Cards, STC Pay, Mada
6. [Paytabs](paytabs.md) - MENA - Cards, Apple Pay, Mada
7. [Thawani](thawani.md) - Oman - Cards, Apple Pay
8. [Telr](telr.md) - UAE - Cards, wallets
9. [Paymob](paymob.md) - Egypt - Cards + Wallets (Enhanced)
10. [Fawry](fawry.md) - Egypt - Cash, cards, wallets
11. [PaySky](paysky.md) - Egypt - Cards, wallets, QR
12. [Prime Payments](prime-payments.md) - Egypt - Cards, wallets
13. [YallaPay](yallapay.md) - Middle East - Wallets, QR

## Cryptocurrency Gateways

14. [NowPayments](nowpayments.md) - 200+ cryptocurrencies
15. [Binance Pay](binance.md) - Major cryptocurrencies
16. [CoinPayments](coinpayments.md) - 2000+ altcoins
17. [Cryptomus](cryptomus.md) - Crypto payments & payouts
18. [NowPayments Invoice](nowpayments-invoice.md) - Crypto invoicing
19. [Changelly](changelly.md) - Crypto exchange payments

## Regional Gateways

20. [Opay](opay.md) - Africa/Middle East - Mobile money, cards
21. [BigPay](bigpay.md) - Malaysia - FPX, e-wallets
22. [PAYCEC](paycec.md) - Vietnam - Cards, e-wallets
23. [Enot](enot.md) - Russia/CIS - Cards, wallets, crypto
24. [OneLat](onelat.md) - Middle East - Wallets, QR

## International & Digital Currency

25. [Stripe](stripe.md) - Global - Cards, wallets
26. [PayPal](paypal.md) - Global - PayPal + Cards (Enhanced)
27. [Payrexx](payrexx.md) - Switzerland - Multi-method
28. [Wise](wise.md) - Global - International transfers
29. [PerfectMoney](perfectmoney.md) - Digital currency
30. [Payeer](payeer.md) - E-wallet + crypto

## Quick Start

Each gateway documentation includes:

1. **Overview** - Region, currencies, payment methods
2. **Configuration** - Required credentials and setup
3. **Usage Examples** - Code samples for common operations
4. **Testing** - Test credentials and scenarios
5. **Limitations** - Known restrictions and considerations
6. **API Reference** - Links to official documentation

## Common Configuration Pattern

All gateways follow this configuration pattern:

```sql
INSERT INTO payment_gateway_configs (
  tenant_id,
  environment_id,
  payment_gateway_id,
  credentials,
  is_active
) VALUES (
  1,
  1,
  (SELECT id FROM payment_gateways WHERE code = '[gateway_code]'),
  '{
    "api_key": "your_api_key",
    "mode": "test"
  }'::jsonb,
  true
);
```

## Implementation Status

All 33 gateways are fully implemented and ready for use.

## Getting Help

For implementation questions:
- Check individual gateway documentation
- Review [Testing Guide](../../GATEWAY_TESTING.md)
- See [Overview](../../PAYMENT_GATEWAYS_OVERVIEW.md)
- Check gateway's official documentation
