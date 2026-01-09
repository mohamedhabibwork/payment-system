# Moyasar Payment Gateway Integration

This document provides comprehensive information about the Moyasar payment gateway integration in the payment system.

## Overview

The Moyasar adapter implements full support for:
- **Payments API**: Create, fetch, update, refund, capture, void payments
- **Invoices API**: Create (single/bulk), fetch, update, cancel invoices
- **Payment Methods**: Credit card, Apple Pay, Samsung Pay, STC Pay, tokenization
- **Webhooks**: Real-time payment and invoice status updates

## Configuration

### Database Setup

Add Moyasar configuration to the `payment_gateway_configs` table for your tenant:

```sql
INSERT INTO payment_gateway_configs (
  tenant_id,
  environment_id,
  payment_gateway_id,
  credentials,
  is_active
) VALUES (
  1, -- your tenant_id
  1, -- your environment_id
  (SELECT id FROM payment_gateways WHERE code = 'moyasar'),
  '{
    "api_key": "sk_test_YOUR_SECRET_KEY",
    "publishable_key": "pk_test_YOUR_PUBLISHABLE_KEY",
    "mode": "test"
  }'::jsonb,
  true
);
```

### Credentials

Obtain your API credentials from the Moyasar Dashboard:
- **Test Mode**: Use `sk_test_*` and `pk_test_*` keys
- **Live Mode**: Use `sk_live_*` and `pk_live_*` keys

## Usage Examples

### 1. Process Credit Card Payment

```typescript
const paymentData = {
  gateway_code: 'moyasar',
  tenant_id: 1,
  environment_id: 1,
  amount: '100.00',
  currency_code: 'SAR',
  customer_id: 123,
  payment_gateway_id: 5,
  description: 'Order #12345',
  metadata: {
    source_type: 'creditcard',
    card_holder_name: 'John Doe',
    card_number: '4111111111111111', // Test card
    card_exp_month: '12',
    card_exp_year: '2025',
    card_cvc: '123',
    enable_3ds: true, // Enable 3D Secure
    save_card: false, // Set to true to tokenize
  }
};

const result = await paymentService.processPayment(paymentData);
```

**Response:**
- If 3DS required: `status: 'pending'`, `metadata.transaction_url` contains 3DS challenge URL
- If successful: `status: 'completed'`
- If failed: `status: 'failed'` with error message

### 2. Process Payment with Saved Token

```typescript
const paymentData = {
  gateway_code: 'moyasar',
  tenant_id: 1,
  amount: '50.00',
  currency_code: 'SAR',
  metadata: {
    source_type: 'token',
    payment_token: 'token_xyz123', // Previously saved token
    enable_3ds: false, // Optional, depends on token status
  }
};

const result = await paymentService.processPayment(paymentData);
```

### 3. Process Apple Pay Payment

```typescript
const paymentData = {
  gateway_code: 'moyasar',
  tenant_id: 1,
  amount: '75.00',
  currency_code: 'SAR',
  metadata: {
    source_type: 'applepay',
    apple_pay_token: 'encrypted_apple_pay_token',
    save_card: true, // Optional: save for future use
  }
};

const result = await paymentService.processPayment(paymentData);
```

### 4. Process STC Pay Payment

```typescript
const paymentData = {
  gateway_code: 'moyasar',
  tenant_id: 1,
  amount: '200.00',
  currency_code: 'SAR',
  metadata: {
    source_type: 'stcpay',
    stc_mobile: '0501234567', // Saudi mobile number
    stc_cashier: 'Cashier-01', // Optional
    stc_branch: 'Branch-A', // Optional
  }
};

const result = await paymentService.processPayment(paymentData);
```

**Note**: STC Pay requires OTP verification. The response will contain `metadata.transaction_url` for OTP collection.

### 5. Authorize Payment (Capture Later)

```typescript
const paymentData = {
  gateway_code: 'moyasar',
  tenant_id: 1,
  amount: '150.00',
  currency_code: 'SAR',
  metadata: {
    source_type: 'creditcard',
    card_holder_name: 'Jane Smith',
    card_number: '5111111111111111',
    card_exp_month: '06',
    card_exp_year: '2026',
    card_cvc: '456',
    manual_authorization: true, // Authorize only, don't capture
  }
};

const result = await paymentService.processPayment(paymentData);
// Result status will be 'authorized'

// Later, capture the payment
await moyasarAdapter.capturePayment(result.transactionId, '150.00');
// Or partial capture
await moyasarAdapter.capturePayment(result.transactionId, '100.00');
```

### 6. Void Authorized Payment

```typescript
// Void an authorized payment before capturing
const result = await moyasarAdapter.voidPayment('payment_id_xyz');
```

### 7. Refund Payment

```typescript
const refundData = {
  transaction_id: 123,
  tenant_id: 1,
  amount: '50.00', // Full or partial refund
  reason: 'Customer requested refund',
  created_by: 'admin@example.com'
};

const refund = await paymentService.refundPayment(refundData);
```

### 8. Create Invoice (Hosted Checkout)

```typescript
const invoice = await moyasarAdapter.createInvoice({
  amount: '250.00',
  currency: 'SAR',
  description: 'Subscription renewal',
  callback_url: 'https://yourdomain.com/webhooks/moyasar',
  success_url: 'https://yourdomain.com/payment/success',
  back_url: 'https://yourdomain.com/payment/cancel',
  expired_at: '2025-12-31T23:59:59Z',
  metadata: {
    customer_id: '123',
    order_id: '456'
  }
});

// Redirect customer to invoice.url for payment
console.log('Checkout URL:', invoice.url);
```

### 9. Bulk Create Invoices

```typescript
const invoices = await moyasarAdapter.bulkCreateInvoices([
  {
    amount: '100.00',
    currency: 'SAR',
    description: 'Invoice #1',
  },
  {
    amount: '200.00',
    currency: 'SAR',
    description: 'Invoice #2',
  },
  // Up to 50 invoices
]);

console.log(`Created ${invoices.invoices.length} invoices`);
```

### 10. Fetch Payment Status

```typescript
const payment = await moyasarAdapter.fetchPayment('payment_id_xyz');
console.log('Payment status:', payment.status);
console.log('Amount:', payment.amount_format);
```

### 11. Update Payment Metadata

```typescript
const updated = await moyasarAdapter.updatePayment('payment_id_xyz', {
  description: 'Updated description',
  metadata: {
    internal_ref: 'REF-123',
    notes: 'Customer requested invoice'
  }
});
```

### 12. Cancel Invoice

```typescript
const cancelled = await moyasarAdapter.cancelInvoice('invoice_id_xyz');
console.log('Invoice status:', cancelled.status); // 'canceled'
```

## Webhook Integration

### Setup

1. Configure webhook URL in Moyasar Dashboard
2. Use endpoint: `https://yourdomain.com/api/webhooks/moyasar`

### Webhook Handler

```typescript
const webhookData = {
  gateway_code: 'moyasar',
  tenant_id: 1,
  environment_id: 1,
  payment_gateway_id: 5,
  payload: JSON.stringify(req.body), // Moyasar webhook payload
  signature: req.headers['x-moyasar-signature'], // If available
};

const event = await paymentService.handleWebhook(webhookData);
```

### Webhook Event Types

The adapter maps Moyasar webhooks to internal event types:

| Moyasar Status | Event Type | Description |
|---------------|-----------|-------------|
| `paid` | `payment.paid` | Payment completed successfully |
| `failed` | `payment.failed` | Payment failed |
| `authorized` | `payment.authorized` | Payment authorized (needs capture) |
| `captured` | `payment.captured` | Payment captured |
| `refunded` | `payment.refunded` | Payment refunded |
| `voided` | `payment.voided` | Authorization voided |
| Invoice `paid` | `invoice.paid` | Invoice paid |
| Invoice `expired` | `invoice.expired` | Invoice expired |
| Invoice `canceled` | `invoice.canceled` | Invoice canceled |

## Testing

### Test Credentials

Use Moyasar test credentials:
- API Key: `sk_test_...`
- Publishable Key: `pk_test_...`
- Mode: `test`

### Test Card Numbers

| Card Number | Result |
|------------|--------|
| 4111111111111111 | Success (no 3DS) |
| 5200000000000007 | 3DS challenge required |
| 4000000000000002 | Card declined |
| 4000000000000069 | Expired card |
| 4000000000000127 | Incorrect CVC |

### Test STC Pay

Use any valid Saudi mobile number format in test mode:
- `0501234567`
- `+966501234567`
- `00966501234567`

### Currency Support

Moyasar primarily supports GCC currencies:
- **SAR** (Saudi Riyal) - 100 halalas = 1 SAR
- **KWD** (Kuwaiti Dinar) - 1000 fils = 1 KWD
- **BHD** (Bahraini Dinar) - 1000 fils = 1 BHD
- **OMR** (Omani Rial) - 1000 baisa = 1 OMR
- **AED** (UAE Dirham) - 100 fils = 1 AED

### Amount Conversion

The adapter automatically handles amount conversion:
- Input: `"100.00"` (string in major units)
- Moyasar API: `10000` (integer in smallest unit for SAR)
- For KWD: `"100.00"` → `100000` (3 decimal places)

## Error Handling

The adapter handles Moyasar API errors and returns standardized error responses:

```typescript
{
  success: false,
  status: 'failed',
  message: 'Human-readable error message'
}
```

Common error scenarios:
- Invalid card number
- Insufficient funds
- Card declined by issuer
- 3DS authentication failed
- Invalid API credentials
- Rate limiting

## Payment Flow Diagrams

### Credit Card Payment with 3DS

```
Client → API → Moyasar → 3DS Challenge → Customer → 3DS Provider → Moyasar → Webhook → API
```

### Authorization + Capture Flow

```
1. Create Payment (manual: true) → Status: authorized
2. Ship goods/services
3. Capture Payment → Status: captured/completed
```

### Invoice Payment Flow

```
1. Create Invoice → Get checkout URL
2. Redirect customer → Customer pays → Moyasar processes
3. Webhook notification → Update order status
4. Redirect to success_url
```

## Best Practices

1. **Always use 3DS** for credit card payments (default: enabled)
2. **Store payment tokens** for recurring payments instead of card details
3. **Handle webhooks** for real-time status updates
4. **Use invoices** for hosted checkout (simpler integration)
5. **Implement idempotency** using `given_id` for payment creation
6. **Validate amounts** before processing (minimum 100 halalas for SAR)
7. **Handle authorization expiry** (capture within 7 days typically)
8. **Test error scenarios** thoroughly before going live
9. **Use metadata** to link payments to your internal records
10. **Monitor webhook failures** and implement retry logic

## API Reference

Full Moyasar API documentation:
- [Payments API](https://docs.moyasar.com/api/payments/01-create-payment)
- [Invoices API](https://docs.moyasar.com/api/invoices/01-create-invoice)
- [Response Codes](https://docs.moyasar.com/api/payments/08-payment-status-reference)

## Support

For Moyasar-specific issues:
- Dashboard: https://dashboard.moyasar.com
- Support: 800 1111848
- Email: [email protected]
- Documentation: https://docs.moyasar.com

## Status Mapping

Internal system status mapping from Moyasar:

| Moyasar Status | Internal Status | Description |
|---------------|----------------|-------------|
| `initiated` | `pending` | Awaiting 3DS/OTP |
| `paid` | `completed` | Payment successful |
| `authorized` | `authorized` | Authorized, needs capture |
| `failed` | `failed` | Payment failed |
| `refunded` | `refunded` | Fully refunded |
| `captured` | `completed` | Captured after authorization |
| `voided` | `voided` | Authorization voided |

## Security Considerations

1. **Never expose API keys** in client-side code
2. **Use publishable key** for client-side integrations only
3. **Validate webhook payloads** before processing
4. **Use HTTPS** for all API communications
5. **Implement rate limiting** on your webhook endpoints
6. **Store credentials** securely in database (encrypted)
7. **Rotate API keys** periodically
8. **Monitor for suspicious activity** (multiple failed payments)
9. **Comply with PCI DSS** if handling card data directly
10. **Use tokenization** to reduce PCI compliance scope

## Troubleshooting

### Payment Stuck in "initiated" Status

- Customer didn't complete 3DS challenge
- Redirect to `transaction_url` to complete authentication
- Payment will expire after 24 hours if not completed

### Refund Failed

- Payment must be in `paid` or `captured` status
- Cannot refund more than captured amount
- Check if payment was already refunded

### Webhook Not Received

- Verify webhook URL in Moyasar Dashboard
- Check firewall/security rules
- Ensure endpoint returns 200 OK
- Review webhook logs in Moyasar Dashboard

### Capture Failed

- Payment must be in `authorized` status
- Authorization may have expired (typically 7 days)
- Cannot capture more than authorized amount

### Invalid Amount Error

- Amount must be >= 100 (smallest currency unit)
- For SAR: minimum 1.00 SAR (100 halalas)
- For KWD: minimum 0.100 KWD (100 fils)

## Migration Notes

If migrating from another gateway to Moyasar:

1. Update gateway configuration in database
2. Test all payment flows in sandbox
3. Update client-side integrations (if any)
4. Configure webhooks
5. Train support team on Moyasar dashboard
6. Plan for token migration (if applicable)
7. Monitor transactions closely after go-live
8. Keep fallback gateway active initially

## Changelog

### Version 1.0.0 (2025-01-09)
- Initial Moyasar integration
- Full Payments API support
- Full Invoices API support
- All payment methods (card, Apple Pay, Samsung Pay, STC Pay)
- Webhook handling
- Authorization + Capture flow
- Tokenization support
