# NowPayments Cryptocurrency Gateway Integration

## Overview

NowPayments is a leading cryptocurrency payment gateway supporting 200+ cryptocurrencies with auto-conversion options.

- **Region**: Global
- **Website**: https://nowpayments.io
- **Documentation**: https://nowpayments.io/doc
- **Currencies**: 200+ cryptocurrencies (BTC, ETH, LTC, XMR, USDT, etc.)
- **Payment Methods**: Cryptocurrency payments

## Features

✅ 200+ cryptocurrencies
✅ Auto-conversion to fiat or preferred coin
✅ Fixed rate payments
✅ Custody options
✅ Mass payouts
✅ IPN webhooks
✅ Payment links
✅ Low fees (0.5%)
✅ No KYC for merchants
✅ API-first design

## Configuration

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
  (SELECT id FROM payment_gateways WHERE code = 'nowpayments'),
  '{
    "api_key": "your_api_key",
    "ipn_secret": "ipn_secret_key",
    "mode": "sandbox"
  }'::jsonb,
  true
);
```

## Usage Examples

### 1. Create Crypto Payment

```typescript
const paymentData = {
  gateway_code: 'nowpayments',
  tenant_id: 1,
  amount: '100.00',
  currency_code: 'USD',
  metadata: {
    pay_currency: 'btc', // Customer pays in BTC
    ipn_callback_url: 'https://yourdomain.com/webhooks/nowpayments',
    order_id: 'ORDER-123',
    success_url: 'https://yourdomain.com/success',
    cancel_url: 'https://yourdomain.com/cancel',
  }
};

const result = await paymentService.processPayment(paymentData);

// Response includes payment address and amount
{
  success: false, // Pending until confirmed
  transactionId: 'payment_id_123',
  status: 'pending',
  metadata: {
    pay_address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
    pay_amount: 0.0025, // BTC amount
    pay_currency: 'btc',
    payment_url: 'https://nowpayments.io/payment/?iid=xxx',
  }
}
```

### 2. Multi-Currency Payment (Let Customer Choose)

```typescript
const paymentData = {
  gateway_code: 'nowpayments',
  tenant_id: 1,
  amount: '50.00',
  currency_code: 'USD',
  metadata: {
    // Don't specify pay_currency - customer chooses on payment page
    ipn_callback_url: 'https://yourdomain.com/webhooks/nowpayments',
    order_id: 'ORDER-456',
  }
};

const result = await paymentService.processPayment(paymentData);
// Customer will see all 200+ coin options
```

### 3. Auto-Convert to Preferred Coin

```typescript
const paymentData = {
  gateway_code: 'nowpayments',
  tenant_id: 1,
  amount: '200.00',
  currency_code: 'USD',
  metadata: {
    pay_currency: 'eth', // Customer pays ETH
    payout_currency: 'usdt', // You receive USDT
    ipn_callback_url: 'https://yourdomain.com/webhooks/nowpayments',
  }
};

const result = await paymentService.processPayment(paymentData);
```

### 4. Get Estimated Price

```typescript
const adapter = nowpaymentsAdapter;
const estimate = await adapter.getEstimatedPrice('100', 'USD', 'BTC');

console.log('Customer needs to pay:', estimate.estimated_amount, 'BTC');
```

### 5. Get Available Currencies

```typescript
const adapter = nowpaymentsAdapter;
const currencies = await adapter.getAvailableCurrencies();

console.log('Supported coins:', currencies);
// ['btc', 'eth', 'ltc', 'xmr', 'usdt', ...]
```

### 6. Check Payment Status

```typescript
const adapter = nowpaymentsAdapter;
const payment = await adapter.fetchPayment('payment_id_123');

console.log('Status:', payment.payment_status);
console.log('Actually paid:', payment.actually_paid);
console.log('Pay currency:', payment.pay_currency);
```

## Webhook Handling

### IPN (Instant Payment Notification)

```typescript
@Post('webhooks/nowpayments')
async handleNowPaymentsIPN(@Req() req: Request) {
  const signature = req.headers['x-nowpayments-sig'];
  
  const webhookData = {
    gateway_code: 'nowpayments',
    tenant_id: 1,
    environment_id: 1,
    payment_gateway_id: 6,
    payload: JSON.stringify(req.body),
    signature: signature,
  };

  const event = await this.paymentService.handleWebhook(webhookData);
  
  return { status: 'ok' };
}
```

### IPN Signature Verification

```typescript
const crypto = require('crypto');

function verifyIPN(payload: string, signature: string, ipnSecret: string): boolean {
  const hmac = crypto.createHmac('sha512', ipnSecret);
  hmac.update(payload);
  const computed = hmac.digest('hex');
  return computed === signature;
}
```

### Payment Statuses

| Status | Description | Action |
|--------|-------------|--------|
| `waiting` | Waiting for payment | Show payment details to customer |
| `confirming` | Transaction confirming | Wait for confirmations |
| `confirmed` | Payment confirmed | Process order |
| `sending` | Sending to your wallet | Wait for receipt |
| `partially_paid` | Underpayment | Request additional payment or refund |
| `finished` | Payment complete | Order fulfilled |
| `failed` | Payment failed | Cancel order |
| `expired` | Payment expired | Create new payment |

## Supported Cryptocurrencies

### Major Coins
BTC, ETH, LTC, BCH, XMR, DASH, ZEC, XRP, XLM, TRX, BNB, ADA, DOT, LINK

### Stablecoins
USDT (TRC20, ERC20, Polygon), USDC, BUSD, DAI, TUSD

### Altcoins
200+ coins including DeFi tokens, meme coins, and emerging projects

Full list: https://nowpayments.io/supported-coins

## Testing

### Sandbox Mode

- Use `mode: "sandbox"` in configuration
- Get sandbox API key from dashboard
- Test with test cryptocurrencies (no real value)
- All features available in sandbox

### Test Flow

1. Create payment in sandbox
2. Payment will auto-complete after 30 seconds
3. Test webhook delivery
4. Verify order processing

## Fees

- **Standard**: 0.5% per transaction
- **Custody**: 1% (with custodial wallet)
- **No Setup Fees**
- **No Monthly Fees**
- **Network Fees**: Paid by customer

## Use Cases

### 1. E-commerce
Accept crypto payments for products/services

### 2. SaaS Subscriptions
Recurring crypto payments for subscriptions

### 3. Donations
Accept donations in any cryptocurrency

### 4. Global Payments
Accept payments from anywhere without banking restrictions

### 5. Remittances
Cross-border payments with low fees

## Best Practices

1. **Set Appropriate Timeout**: Default 1 hour, adjust based on coin
2. **Handle Underpayment**: Decide policy (refund or request difference)
3. **Monitor Confirmations**: Different coins require different confirmation counts
4. **Use Auto-Convert**: Avoid crypto volatility risk
5. **Display QR Code**: Make it easy for mobile wallet users
6. **Show Multiple Options**: Let customers choose their preferred coin
7. **Implement IPN**: Critical for tracking payment status
8. **Set Success/Cancel URLs**: Good UX after payment
9. **Handle Partial Payments**: Clear policy for underpayment/overpayment
10. **Monitor Exchange Rates**: Prices can change during payment window

## Security

- ✅ No customer KYC required
- ✅ Non-custodial options available
- ✅ IPN signature verification
- ✅ Payment timeouts
- ✅ Blockchain verified
- ✅ SOC 2 Type II certified

## Troubleshooting

### Payment Not Confirming
**Cause**: Low network fee or blockchain congestion
**Solution**: Wait for confirmations or contact support

### Underpayment
**Cause**: Exchange rate changed during payment
**Solution**: Request additional payment or process partial

### Webhook Not Received
**Cause**: Firewall or endpoint issue
**Solution**: Check IPN callback URL, verify signature, return 200 OK

## Support

- **Email**: support@nowpayments.io
- **Telegram**: @NOWPayments_bot
- **Dashboard**: https://dashboard.nowpayments.io
- **API Status**: https://status.nowpayments.io
