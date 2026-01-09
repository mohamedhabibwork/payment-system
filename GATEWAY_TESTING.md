# Payment Gateway Testing Guide

This comprehensive guide provides testing instructions for all 33 integrated payment gateways.

## Table of Contents

- [Testing Prerequisites](#testing-prerequisites)
- [Test Environment Setup](#test-environment-setup)
- [Gateway Testing Matrix](#gateway-testing-matrix)
- [Test Scenarios](#test-scenarios)
- [Test Credentials](#test-credentials)

## Testing Prerequisites

1. **Database Configuration**: Each gateway must be configured in `payment_gateway_configs` table
2. **Test Credentials**: Obtain sandbox/test credentials from each gateway provider
3. **Webhook Setup**: Configure test webhook endpoints
4. **Network Access**: Ensure API endpoints are accessible
5. **Currency Support**: Verify supported currencies for each gateway

## Test Environment Setup

### 1. Configure Test Database

```sql
-- Example for each gateway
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
  '[credentials_json]'::jsonb,
  true
);
```

### 2. Start Services

```bash
# Start payment service
yarn workspace payment-service start:dev

# Start API gateway
yarn workspace api-gateway start:dev
```

### 3. Configure Webhooks

Set up ngrok or similar tool for local testing:

```bash
ngrok http 3000
# Use the ngrok URL for webhook callbacks
```

## Gateway Testing Matrix

| Gateway | Card Payments | Wallets | Crypto | Refunds | Capture/Auth | Webhooks | Status |
|---------|--------------|---------|--------|---------|--------------|----------|--------|
| **Existing** |
| Stripe | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | Production |
| PayPal | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | Enhanced |
| Paymob | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | Enhanced |
| Fawry | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | Production |
| Moyasar | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | Production |
| **Middle East & GCC** |
| Kashier | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | New |
| HyperPay | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | New |
| Tap | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | New |
| ClickPay | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | New |
| Paytabs | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | New |
| Thawani | ✅ | ❌ | ❌ | ✅ | ❌ | ✅ | New |
| Telr | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | New |
| PaySky | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | New |
| Prime Payments | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | New |
| YallaPay | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | New |
| **Cryptocurrency** |
| NowPayments | ❌ | ❌ | ✅ | ⚠️ | ❌ | ✅ | New |
| Binance Pay | ❌ | ❌ | ✅ | ✅ | ❌ | ✅ | New |
| CoinPayments | ❌ | ❌ | ✅ | ⚠️ | ❌ | ✅ | New |
| Cryptomus | ❌ | ❌ | ✅ | ✅ | ❌ | ✅ | New |
| NowPayments Invoice | ❌ | ❌ | ✅ | ⚠️ | ❌ | ✅ | New |
| Changelly | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | New |
| **Regional** |
| Opay | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | New |
| BigPay | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | New |
| PAYCEC | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | New |
| Enot | ✅ | ✅ | ✅ | ⚠️ | ❌ | ✅ | New |
| OneLat | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | New |
| **International** |
| Payrexx | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | New |
| Wise | ❌ | ❌ | ❌ | ⚠️ | ❌ | ✅ | New |
| **Digital Currency** |
| PerfectMoney | ❌ | ❌ | ❌ | ⚠️ | ❌ | ✅ | New |
| Payeer | ✅ | ✅ | ✅ | ⚠️ | ❌ | ✅ | New |

**Legend:**
- ✅ Fully Supported
- ⚠️ Limited/Manual Support
- ❌ Not Applicable

## Test Scenarios

### Scenario 1: Basic Card Payment

```typescript
const paymentData = {
  gateway_code: '[gateway]',
  tenant_id: 1,
  environment_id: 1,
  amount: '100.00',
  currency_code: 'SAR',
  customer_id: 123,
  payment_gateway_id: [gateway_id],
  description: 'Test Payment',
  metadata: {
    source_type: 'creditcard',
    card_holder_name: 'Test User',
    card_number: '4111111111111111', // Test card
    card_exp_month: '12',
    card_exp_year: '2025',
    card_cvc: '123',
  }
};

const result = await paymentService.processPayment(paymentData);
```

### Scenario 2: Tokenized Payment

```typescript
const paymentData = {
  gateway_code: '[gateway]',
  tenant_id: 1,
  amount: '50.00',
  currency_code: 'SAR',
  payment_method_id: 'token_xyz123',
  description: 'Recurring Payment',
};

const result = await paymentService.processPayment(paymentData);
```

### Scenario 3: Wallet Payment (Paymob)

```typescript
const paymentData = {
  gateway_code: 'paymob',
  tenant_id: 1,
  amount: '75.00',
  currency_code: 'EGP',
  metadata: {
    payment_method: 'vodafone_cash', // or 'orange_money', 'etisalat_cash', 'meeza_wallet'
    customer_phone: '01012345678',
    customer_email: '[email protected]',
  }
};

const result = await paymentService.processPayment(paymentData);
```

### Scenario 4: Cryptocurrency Payment

```typescript
const paymentData = {
  gateway_code: 'nowpayments',
  tenant_id: 1,
  amount: '100.00',
  currency_code: 'USD',
  metadata: {
    pay_currency: 'btc', // or 'eth', 'ltc', etc.
    ipn_callback_url: 'https://yourdomain.com/webhooks/nowpayments',
  }
};

const result = await paymentService.processPayment(paymentData);
```

### Scenario 5: Authorization + Capture

```typescript
// Step 1: Authorize
const authData = {
  gateway_code: 'tap', // or 'hyperpay', 'clickpay', etc.
  tenant_id: 1,
  amount: '150.00',
  currency_code: 'SAR',
  metadata: {
    manual_authorization: true,
    card_holder_name: 'Test User',
    card_number: '4111111111111111',
    card_exp_month: '12',
    card_exp_year: '2025',
    card_cvc: '123',
  }
};

const authResult = await paymentService.processPayment(authData);
// authResult.status should be 'authorized'

// Step 2: Capture (ship goods, then capture)
const adapter = await paymentService.getAdapter('tap');
const captureResult = await adapter.capturePayment(authResult.transactionId, '150.00');
```

### Scenario 6: Full Refund

```typescript
const refundData = {
  transaction_id: 123,
  tenant_id: 1,
  amount: '100.00', // Full refund
  reason: 'Customer requested refund',
  created_by: 'admin@example.com'
};

const refund = await paymentService.refundPayment(refundData);
```

### Scenario 7: Partial Refund

```typescript
const refundData = {
  transaction_id: 123,
  tenant_id: 1,
  amount: '50.00', // Partial refund (original was 100.00)
  reason: 'Partial refund for item return',
  created_by: 'admin@example.com'
};

const refund = await paymentService.refundPayment(refundData);
```

### Scenario 8: Webhook Handling

```typescript
// In your webhook controller
const webhookData = {
  gateway_code: '[gateway]',
  tenant_id: 1,
  environment_id: 1,
  payment_gateway_id: [gateway_id],
  payload: JSON.stringify(req.body),
  signature: req.headers['x-signature'], // Header varies by gateway
};

const event = await paymentService.handleWebhook(webhookData);
```

## Test Credentials

### Stripe
```json
{
  "secret_key": "sk_test_...",
  "webhook_secret": "whsec_...",
  "api_version": "2024-12-18.acacia"
}
```
Test Cards: 4242424242424242 (success), 4000000000000002 (declined)

### PayPal
```json
{
  "client_id": "sandbox_client_id",
  "client_secret": "sandbox_secret",
  "mode": "sandbox"
}
```
Test Account: Use PayPal sandbox test accounts

### Moyasar
```json
{
  "api_key": "sk_test_...",
  "publishable_key": "pk_test_...",
  "mode": "test"
}
```
Test Cards: 4111111111111111 (success)

### Tap
```json
{
  "secret_key": "sk_test_...",
  "mode": "test"
}
```
Test Cards: 4111111111111111

### NowPayments
```json
{
  "api_key": "sandbox_api_key",
  "ipn_secret": "ipn_secret",
  "mode": "sandbox"
}
```
Test in sandbox mode with test cryptocurrencies

### Binance Pay
```json
{
  "api_key": "test_api_key",
  "api_secret": "test_secret",
  "merchant_id": "test_merchant",
  "mode": "test"
}
```

## Test Card Numbers by Gateway

### Universal Test Cards
- **VISA Success**: 4111111111111111
- **Mastercard Success**: 5200000000000007
- **AMEX Success**: 378282246310005
- **Declined**: 4000000000000002
- **Insufficient Funds**: 4000000000009995
- **Expired Card**: 4000000000000069
- **Invalid CVC**: 4000000000000127

### Gateway-Specific Test Data

#### HyperPay
- Success: 4200000000000000
- 3DS Required: 5200000000000007
- Declined: 4000000000000002

#### Kashier
- Success: 4111111111111111
- Test Mode: Use sandbox credentials

#### ClickPay/Paytabs
- VISA: 4111111111111111
- Mastercard: 5200000000000007
- Mada: 5297412542005689

#### Paymob Wallets
Test with Egyptian mobile numbers:
- Vodafone Cash: 01012345678
- Orange Money: 01112345678
- Etisalat Cash: 01512345678
- Meeza: Any Egyptian card

#### Cryptocurrency Gateways
Use sandbox environments with test balances.
No real cryptocurrency required for testing.

## Testing Checklist

### For Each Gateway

- [ ] **Configuration**
  - [ ] Add gateway config to database
  - [ ] Verify credentials are correct
  - [ ] Test both sandbox and production URLs

- [ ] **Basic Payment**
  - [ ] Process successful payment
  - [ ] Handle declined payment
  - [ ] Handle insufficient funds
  - [ ] Handle expired card
  - [ ] Handle invalid CVV

- [ ] **Payment Methods**
  - [ ] Create payment method/token
  - [ ] Use saved token for payment
  - [ ] Delete payment method

- [ ] **Refunds**
  - [ ] Full refund
  - [ ] Partial refund
  - [ ] Multiple partial refunds
  - [ ] Refund error handling

- [ ] **Authorization/Capture** (if supported)
  - [ ] Authorize payment
  - [ ] Capture full amount
  - [ ] Capture partial amount
  - [ ] Void authorization

- [ ] **Webhooks**
  - [ ] Payment success webhook
  - [ ] Payment failure webhook
  - [ ] Refund webhook
  - [ ] Signature verification
  - [ ] Duplicate webhook handling

- [ ] **Error Handling**
  - [ ] Invalid credentials
  - [ ] Network timeout
  - [ ] Invalid amount
  - [ ] Unsupported currency
  - [ ] Rate limiting

- [ ] **Edge Cases**
  - [ ] Zero amount (if allowed)
  - [ ] Very large amount
  - [ ] Multiple currencies
  - [ ] Concurrent payments
  - [ ] Idempotency

## Automated Test Suite

### Unit Tests

```typescript
describe('KashierAdapter', () => {
  let adapter: KashierAdapter;
  let httpService: HttpService;

  beforeEach(() => {
    httpService = new HttpService();
    adapter = new KashierAdapter(httpService);
    adapter.configure({
      apiKey: 'test_key',
      merchantId: 'test_merchant',
      mode: 'test',
    });
  });

  it('should process payment successfully', async () => {
    // Mock HTTP response
    jest.spyOn(httpService, 'post').mockReturnValue(
      of({
        data: {
          response: {
            status: 'SUCCESS',
            transaction_id: 'txn_123',
            order_id: 'order_123',
          },
        },
      } as any)
    );

    const result = await adapter.processPayment({
      amount: '100.00',
      currency: 'EGP',
      customerId: 'cust_123',
      description: 'Test payment',
    });

    expect(result.success).toBe(true);
    expect(result.status).toBe('completed');
  });

  it('should handle refund', async () => {
    // Test refund logic
  });

  it('should handle webhook', async () => {
    // Test webhook processing
  });
});
```

### Integration Tests

```typescript
describe('Gateway Integration Tests', () => {
  it('should process payment through Kashier', async () => {
    const paymentService = app.get(PaymentService);
    
    const result = await paymentService.processPayment({
      gateway_code: 'kashier',
      tenant_id: 1,
      amount: '100.00',
      currency_code: 'EGP',
      // ... other fields
    });

    expect(result).toBeDefined();
    expect(result.transaction_id).toBeTruthy();
  });

  // Repeat for all gateways
});
```

## Performance Testing

### Load Testing

Test concurrent payments:

```bash
# Using Apache Bench
ab -n 1000 -c 10 -H "Content-Type: application/json" \
  -p payment.json \
  http://localhost:3000/api/payments

# Using k6
k6 run --vus 10 --duration 30s payment-test.js
```

### Latency Benchmarks

Target response times:
- Payment Creation: < 2s
- Refund Processing: < 3s
- Webhook Processing: < 500ms
- Payment Status Check: < 1s

## Security Testing

### Test Security Features

1. **Webhook Signature Verification**
   - Test valid signature
   - Test invalid signature
   - Test missing signature
   - Test replay attacks

2. **Credential Validation**
   - Test invalid API keys
   - Test expired credentials
   - Test wrong environment credentials

3. **Input Validation**
   - Test SQL injection attempts
   - Test XSS in descriptions
   - Test invalid amounts (negative, zero, huge)
   - Test invalid currencies

4. **Rate Limiting**
   - Test request throttling
   - Test burst traffic handling
   - Test per-gateway limits

## Monitoring & Logging

### What to Monitor

1. **Success Rates**: Track % of successful payments per gateway
2. **Latency**: Average response times
3. **Error Rates**: Failed payments by error type
4. **Webhook Delivery**: Successful webhook processing rate
5. **Currency Distribution**: Most used currencies per gateway

### Sample Metrics Query

```sql
-- Payment success rate by gateway (last 24 hours)
SELECT 
  pg.name as gateway_name,
  COUNT(*) as total_payments,
  SUM(CASE WHEN t.status_id = 2 THEN 1 ELSE 0 END) as successful,
  ROUND(SUM(CASE WHEN t.status_id = 2 THEN 1 ELSE 0 END)::numeric / COUNT(*) * 100, 2) as success_rate
FROM transactions t
JOIN payment_gateways pg ON t.payment_gateway_id = pg.id
WHERE t.created_at >= NOW() - INTERVAL '24 hours'
GROUP BY pg.name
ORDER BY total_payments DESC;
```

## Troubleshooting Common Issues

### Issue: Payment Stuck in Pending

**Solution:**
1. Check if 3DS authentication required
2. Verify webhook is configured correctly
3. Check transaction status via gateway dashboard
4. Verify customer completed payment flow

### Issue: Webhook Not Received

**Solution:**
1. Verify webhook URL in gateway dashboard
2. Check firewall rules
3. Test webhook endpoint directly
4. Review gateway webhook logs
5. Ensure endpoint returns 200 OK

### Issue: Refund Failed

**Solution:**
1. Verify payment is in refundable status
2. Check refund amount doesn't exceed captured amount
3. Verify gateway supports programmatic refunds
4. Check if manual refund required

### Issue: Invalid Credentials

**Solution:**
1. Verify API keys are for correct environment (test/production)
2. Check credentials haven't expired
3. Verify all required credentials provided
4. Test credentials in gateway dashboard

### Issue: Currency Not Supported

**Solution:**
1. Check gateway's supported currencies
2. Verify currency code format (ISO 4217)
3. Some gateways have regional restrictions
4. Consider using multi-currency conversion

## Gateway-Specific Testing Notes

### Cryptocurrency Gateways

- Use sandbox/testnet for testing
- No real cryptocurrency required
- Test with multiple coin types
- Verify exchange rate calculations
- Test payment expiration handling

### Middle East Gateways

- Test with regional currencies (SAR, AED, EGP, OMR, KWD)
- Verify 3DS2 compliance
- Test Mada cards (Saudi Arabia)
- Test local payment methods

### Wallet Payments

- Use test mobile numbers
- Test OTP flow
- Verify wallet balance checks
- Test wallet-specific error codes

### International Transfers (Wise)

- Test multi-currency accounts
- Verify recipient account setup
- Test transfer status polling
- Check compliance requirements

## Compliance Testing

### PCI DSS

- [ ] No card data stored in database
- [ ] Card data transmitted over HTTPS
- [ ] Tokenization used for recurring payments
- [ ] Logs sanitized of sensitive data

### Regional Compliance

- [ ] **Saudi Arabia**: Mada support tested
- [ ] **Egypt**: Wallet integrations tested
- [ ] **GCC**: Local payment methods tested
- [ ] **Europe**: GDPR compliance verified

## Test Data Cleanup

After testing:

```sql
-- Clean up test transactions
DELETE FROM transactions 
WHERE description LIKE 'Test%' 
  AND created_at >= NOW() - INTERVAL '1 day'
  AND tenant_id = [test_tenant_id];

-- Clean up test payment methods
DELETE FROM payment_methods
WHERE tenant_id = [test_tenant_id]
  AND metadata->>'test' = 'true';
```

## Continuous Integration

### CI/CD Pipeline

```yaml
# .github/workflows/test-gateways.yml
name: Gateway Integration Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Setup Node
        uses: actions/setup-node@v2
      - name: Install dependencies
        run: yarn install
      - name: Run gateway tests
        run: yarn test:gateways
        env:
          # Add test credentials as secrets
          KASHIER_TEST_KEY: ${{ secrets.KASHIER_TEST_KEY }}
          TAP_TEST_KEY: ${{ secrets.TAP_TEST_KEY }}
          # ... all gateway test credentials
```

## Test Reporting

Generate test reports:

```bash
# Run tests with coverage
yarn test:cov

# Generate HTML report
yarn test:report

# Run specific gateway tests
yarn test kashier
yarn test nowpayments
```

## Support & Resources

For gateway-specific issues, refer to individual gateway documentation or contact:

| Gateway | Support | Documentation |
|---------|---------|---------------|
| Stripe | support@stripe.com | https://stripe.com/docs |
| PayPal | developer.paypal.com | https://developer.paypal.com/docs |
| Moyasar | 800 1111848 | https://docs.moyasar.com |
| Tap | support@tap.company | https://developers.tap.company |
| Kashier | support@kashier.io | https://developers.kashier.io |
| HyperPay | support@hyperpay.com | https://docs.hyperpay.com |
| NowPayments | support@nowpayments.io | https://nowpayments.io/docs |
| Binance Pay | binancepay@binance.com | https://developers.binance.com |

## Next Steps

1. Configure all gateways in your environment
2. Run comprehensive test suite
3. Monitor payment flows in dashboard
4. Train support team on gateway-specific features
5. Gradually enable gateways for production
6. Monitor metrics and error rates
7. Optimize based on performance data

## Appendix: Complete Test Checklist

Use this checklist to track testing progress:

```markdown
## Gateway Testing Progress

### Batch 1: Middle East Priority
- [ ] Kashier
- [ ] HyperPay
- [ ] Tap
- [ ] ClickPay
- [ ] Paytabs

### Batch 2: Cryptocurrency
- [ ] NowPayments
- [ ] Binance
- [ ] CoinPayments
- [ ] Cryptomus

### Batch 3: Regional + Enhanced
- [ ] Thawani
- [ ] Telr
- [ ] PaySky
- [ ] Prime Payments
- [ ] YallaPay
- [ ] PayPal (enhanced)
- [ ] Paymob (enhanced)

### Batch 4: International
- [ ] Opay
- [ ] BigPay
- [ ] PAYCEC
- [ ] Payrexx
- [ ] Wise
- [ ] NowPayments Invoice
- [ ] Changelly

### Batch 5: Digital Currency
- [ ] Enot
- [ ] OneLat
- [ ] PerfectMoney
- [ ] Payeer
```
