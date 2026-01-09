# Tap Payment Gateway Integration

## Overview

Tap is a leading payment gateway serving the GCC region with comprehensive support for cards, digital wallets, and local payment methods.

- **Region**: GCC (Kuwait, Saudi Arabia, UAE, Bahrain, Oman)
- **Website**: https://www.tap.company
- **Documentation**: https://developers.tap.company
- **Currencies**: SAR, KWD, BHD, AED, OMR, USD, EUR
- **Payment Methods**: Cards, Apple Pay, Google Pay, Knet (Kuwait), Benefit (Bahrain), Mada (Saudi)

## Features

✅ Credit/Debit Cards (Visa, Mastercard, Amex, Mada)
✅ Apple Pay & Google Pay
✅ Local payment methods (Knet, Benefit)
✅ 3D Secure authentication
✅ Tokenization & recurring billing
✅ Authorization/Capture flow
✅ Refunds (full & partial)
✅ Webhooks with signature verification
✅ Multi-currency support
✅ PCI DSS Level 1 compliant

## Configuration

### 1. Get Credentials

1. Sign up at https://dashboard.tap.company
2. Navigate to API Keys section
3. Copy your Secret Key (starts with `sk_`)
4. Use `sk_test_` for sandbox, `sk_live_` for production

### 2. Database Configuration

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
  (SELECT id FROM payment_gateways WHERE code = 'tap'),
  '{
    "secret_key": "sk_test_XKokBfNWv6FIYuTMg5sLPjhJ",
    "mode": "test"
  }'::jsonb,
  true
);
```

### 3. Webhook Configuration

Set webhook URL in Tap Dashboard:
```
https://yourdomain.com/api/webhooks/tap
```

## Usage Examples

### 1. Process Card Payment

```typescript
const paymentData = {
  gateway_code: 'tap',
  tenant_id: 1,
  environment_id: 1,
  amount: '100.00',
  currency_code: 'SAR',
  customer_id: 123,
  payment_gateway_id: 5,
  description: 'Order #12345',
  metadata: {
    three_d_secure: true,
    save_card: false,
    customer_first_name: 'Ahmed',
    customer_last_name: 'Ali',
    customer_email: '[email protected]',
    customer_phone: '+966501234567',
    customer_phone_country_code: '+966',
    redirect_url: 'https://yourdomain.com/payment/return',
    webhook_url: 'https://yourdomain.com/webhooks/tap',
  }
};

const result = await paymentService.processPayment(paymentData);

// Response
{
  success: false, // or true if 3DS not required
  transactionId: 'chg_TS02A0720241433Xj1610211910',
  gatewayTransactionId: 'chg_TS02A0720241433Xj1610211910',
  status: 'pending', // or 'completed'
  metadata: {
    tap_id: 'chg_TS02A0720241433Xj1610211910',
    transaction_url: 'https://tap.company/3ds-challenge',
    card_brand: 'MADA',
    card_last_four: '4242'
  }
}
```

### 2. Process with Saved Token

```typescript
const paymentData = {
  gateway_code: 'tap',
  tenant_id: 1,
  amount: '50.00',
  currency_code: 'KWD',
  payment_method_id: 'tok_r5zJ0320241433Bo1610211900', // Saved token
  description: 'Subscription renewal',
};

const result = await paymentService.processPayment(paymentData);
```

### 3. Authorization + Capture Flow

```typescript
// Step 1: Authorize payment
const authData = {
  gateway_code: 'tap',
  tenant_id: 1,
  amount: '150.00',
  currency_code: 'SAR',
  metadata: {
    manual_authorization: true, // Don't capture yet
    customer_email: '[email protected]',
  }
};

const authResult = await paymentService.processPayment(authData);
// authResult.status === 'authorized'

// Step 2: Ship goods/provide service

// Step 3: Capture payment
const adapter = tapAdapter; // Get configured adapter
const captureResult = await adapter.capturePayment(authResult.transactionId, '150.00');
// Or partial capture
const partialCapture = await adapter.capturePayment(authResult.transactionId, '100.00');
```

### 4. Void Authorization

```typescript
const adapter = tapAdapter;
const voidResult = await adapter.voidPayment(authResult.transactionId);
```

### 5. Refund Payment

```typescript
const refundData = {
  transaction_id: 123,
  tenant_id: 1,
  amount: '100.00', // Full or partial
  reason: 'Customer requested refund',
  created_by: 'admin@example.com'
};

const refund = await paymentService.refundPayment(refundData);
```

### 6. Create Payment Token

```typescript
const tokenData = {
  customerId: 'cust_123',
  type: 'card',
  cardNumber: '4111111111111111',
  cardExpMonth: '12',
  cardExpYear: '2025',
  cardCvv: '123',
  billingDetails: {
    name: 'Ahmed Ali',
    email: '[email protected]',
    address: {
      line1: 'Street 123',
      city: 'Riyadh',
      country: 'SA',
    },
  },
};

const token = await tapAdapter.createPaymentMethod(tokenData);
```

### 7. Fetch Payment Status

```typescript
const payment = await tapAdapter.fetchPayment('chg_TS02A0720241433Xj1610211910');

console.log('Status:', payment.status);
console.log('Amount:', payment.amount);
console.log('Currency:', payment.currency);
console.log('Card:', payment.card?.brand, payment.card?.last_four);
```

### 8. Update Payment

```typescript
const updated = await tapAdapter.updatePayment('chg_xxx', {
  description: 'Updated description',
  metadata: {
    internal_ref: 'REF-123',
  }
});
```

## Webhook Handling

### Webhook Events

Tap sends webhooks for:
- `charge.created` - Payment initiated
- `charge.updated` - Payment status changed
- `charge.captured` - Payment captured
- `charge.failed` - Payment failed
- `refund.created` - Refund initiated
- `refund.updated` - Refund status changed

### Webhook Handler

```typescript
// In your webhook controller
@Post('webhooks/tap')
async handleTapWebhook(@Req() req: Request) {
  const signature = req.headers['x-tap-signature'];
  
  const webhookData = {
    gateway_code: 'tap',
    tenant_id: 1,
    environment_id: 1,
    payment_gateway_id: 5,
    payload: JSON.stringify(req.body),
    signature: signature,
  };

  const event = await this.paymentService.handleWebhook(webhookData);
  
  return { received: true };
}
```

### Webhook Verification

```typescript
const crypto = require('crypto');

function verifyTapWebhook(payload: string, signature: string, secretKey: string): boolean {
  const hmac = crypto.createHmac('sha256', secretKey);
  hmac.update(payload);
  const computed = hmac.digest('hex');
  return computed === signature;
}
```

## Testing

### Test Credentials

```json
{
  "secret_key": "sk_test_XKokBfNWv6FIYuTMg5sLPjhJ",
  "mode": "test"
}
```

### Test Cards

| Card Number | Brand | Result |
|-------------|-------|--------|
| 4242424242424242 | VISA | Success |
| 5200000000000007 | Mastercard | Success |
| 5111111111111111 | Mastercard | Success (3DS) |
| 4000000000000002 | VISA | Declined |
| 4000000000009995 | VISA | Insufficient funds |

### Test Currencies

- **SAR** (Saudi Riyal) - Primary
- **KWD** (Kuwaiti Dinar) - 3 decimal places
- **BHD** (Bahraini Dinar) - 3 decimal places
- **AED** (UAE Dirham)
- **OMR** (Omani Rial) - 3 decimal places

### Test Knet (Kuwait)

Use Knet test cards in sandbox mode for Kuwait-specific testing.

## Payment Methods

### Cards
- Visa
- Mastercard
- American Express
- Mada (Saudi domestic scheme)

### Digital Wallets
- Apple Pay
- Google Pay

### Local Methods
- **Knet** (Kuwait) - Local debit network
- **Benefit** (Bahrain) - Local debit network
- **Mada** (Saudi Arabia) - Domestic scheme

## Status Reference

| Tap Status | Internal Status | Description |
|------------|-----------------|-------------|
| INITIATED | pending | Payment created, awaiting action |
| ABANDONED | failed | Customer abandoned payment |
| CANCELLED | failed | Payment cancelled |
| FAILED | failed | Payment failed |
| DECLINED | failed | Card declined by issuer |
| RESTRICTED | failed | Restricted by risk rules |
| CAPTURED | completed | Payment successful |
| VOID | voided | Authorization voided |
| AUTHORIZED | authorized | Authorized, awaiting capture |

## Error Handling

### Common Errors

| Error Code | Description | Solution |
|------------|-------------|----------|
| `charge_not_found` | Invalid charge ID | Verify transaction ID |
| `authentication_failed` | Invalid API key | Check secret key |
| `amount_too_small` | Amount below minimum | Increase amount |
| `currency_not_supported` | Invalid currency | Use supported currency |
| `card_declined` | Card declined | Ask customer to try another card |
| `insufficient_funds` | Insufficient balance | Customer needs to add funds |
| `expired_card` | Card expired | Request updated card details |

### Error Response Format

```json
{
  "errors": [
    {
      "code": "charge_not_found",
      "description": "Charge not found",
      "parameter": "charge_id"
    }
  ]
}
```

## Best Practices

1. **Always Enable 3DS**: Set `threeDSecure: true` for compliance
2. **Save Cards Securely**: Use tokenization, never store card data
3. **Handle Async Flow**: Payment may require customer action (3DS)
4. **Implement Webhooks**: Don't rely only on redirect callbacks
5. **Test All Currencies**: GCC currencies have different decimal places
6. **Use Metadata**: Track internal references
7. **Monitor Performance**: Track success rates per payment method
8. **Handle Mada Cards**: Special handling for Saudi domestic cards
9. **Support Arabic**: Provide Arabic language option for GCC users
10. **Comply with Local Regulations**: Follow SAMA guidelines for KSA

## Limitations

- **Minimum Amount**: 1.00 in smallest currency unit
- **Maximum Amount**: Varies by currency and card type
- **3DS Required**: Mandatory for most transactions
- **Authorization Expiry**: Capture within 7 days
- **Refund Window**: Within 180 days of capture
- **Token Validity**: Tokens don't expire but can be deleted

## Rate Limits

- **API Calls**: 1000 requests/minute
- **Concurrent Requests**: 50
- **Webhook Retries**: Up to 10 attempts with exponential backoff

## Compliance

- ✅ PCI DSS Level 1
- ✅ 3DS2 / SCA compliant
- ✅ SAMA (Saudi) regulations
- ✅ CBK (Kuwait) regulations  
- ✅ GDPR compliant
- ✅ ISO 27001 certified

## Support

- **Email**: support@tap.company
- **Phone**: +965 2209 4090
- **Dashboard**: https://dashboard.tap.company
- **API Status**: https://status.tap.company
- **Documentation**: https://developers.tap.company

## Additional Resources

- [API Reference](https://developers.tap.company/reference)
- [SDKs](https://developers.tap.company/docs/sdks)
- [Postman Collection](https://developers.tap.company/docs/postman)
- [Testing Guide](https://developers.tap.company/docs/testing)

## Changelog

### Version 1.0.0 (2025-01-09)
- Initial Tap integration
- Full Payments API support
- Authorization/Capture flow
- Tokenization support
- Webhook handling
- Multi-currency support
- Local payment methods (Knet, Benefit, Mada)
