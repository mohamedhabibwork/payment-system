# Kashier Payment Gateway Integration

## Overview

Kashier is a leading Egyptian payment gateway offering cards, wallets, and installment solutions.

- **Region**: Egypt, Middle East
- **Website**: https://kashier.io
- **Documentation**: https://developers.kashier.io
- **Currencies**: EGP, USD, SAR, EUR
- **Payment Methods**: Cards, Fawry, Aman, Installments

## Features

✅ Credit/Debit Cards
✅ Fawry (cash/wallet)
✅ Aman (cash)
✅ Installment plans (ValU, Souhoola)
✅ Tokenization
✅ Authorization/Capture
✅ Refunds
✅ Webhooks with HMAC verification
✅ Multi-merchant support
✅ PCI DSS compliant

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
  (SELECT id FROM payment_gateways WHERE code = 'kashier'),
  '{
    "api_key": "your_api_key",
    "merchant_id": "MID-12345-678",
    "mode": "test"
  }'::jsonb,
  true
);
```

## Usage Examples

### Basic Card Payment

```typescript
const paymentData = {
  gateway_code: 'kashier',
  tenant_id: 1,
  amount: '100.00',
  currency_code: 'EGP',
  metadata: {
    payment_method: 'card',
    customer_email: '[email protected]',
    customer_phone: '+201012345678',
  }
};

const result = await paymentService.processPayment(paymentData);
```

### Installment Payment

```typescript
const installmentData = {
  gateway_code: 'kashier',
  tenant_id: 1,
  amount: '1000.00',
  currency_code: 'EGP',
  metadata: {
    payment_method: 'valu', // or 'souhoola'
    installment_period: 6, // months
    customer_email: '[email protected]',
    customer_phone: '+201012345678',
  }
};

const result = await paymentService.processPayment(installmentData);
```

### Fawry Payment

```typescript
const fawryData = {
  gateway_code: 'kashier',
  tenant_id: 1,
  amount: '250.00',
  currency_code: 'EGP',
  metadata: {
    payment_method: 'fawry',
    customer_email: '[email protected]',
    customer_phone: '+201012345678',
  }
};

const result = await paymentService.processPayment(fawryData);
// Result will include Fawry reference number for customer to use at Fawry locations
```

## Testing

### Test Credentials
```json
{
  "api_key": "test_api_key",
  "merchant_id": "MID-TEST",
  "mode": "test"
}
```

### Test Cards
- **Success**: 4111111111111111
- **Declined**: 4000000000000002
- **Test Mode**: All test cards work in sandbox

## Webhook Events

- `payment.success` - Payment completed
- `payment.failure` - Payment failed
- `refund.success` - Refund completed
- `refund.failure` - Refund failed

## Support

- **Email**: support@kashier.io
- **Documentation**: https://developers.kashier.io
- **Dashboard**: https://merchant.kashier.io
