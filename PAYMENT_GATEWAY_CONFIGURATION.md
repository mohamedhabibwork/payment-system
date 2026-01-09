# Payment Gateway Configuration Guide

## Overview

All payment gateway configurations are now stored in the database per tenant and environment. No more hardcoded `process.env` variables in adapters!

## Architecture

### Configuration Flow

```
Request → PaymentService → GatewayConfigService → Database
                ↓                     ↓
          Adapter Configuration    payment_gateways table
                ↓
          Gateway API Call
```

### Key Components

1. **GatewayConfigService** - Loads configurations from database with caching
2. **Adapter.configure()** - Dynamic configuration method on each adapter
3. **Database Storage** - Credentials stored in `payment_gateways.credentials` JSON field

## Database Schema

```sql
payment_gateways
├── tenant_id         -- Multi-tenant isolation
├── environment_id    -- Environment-specific configs
├── code              -- Gateway identifier (stripe, paypal, paymob, fawry)
├── name              -- Display name
├── credentials       -- JSONB field with gateway-specific credentials
├── active            -- Enable/disable gateway
└── priority          -- Processing order
```

## Configuration Per Gateway

### Stripe

```json
{
  "secret_key": "sk_test_...",
  "webhook_secret": "whsec_...",
  "api_version": "2024-12-18.acacia"
}
```

**Usage**:
```typescript
const adapter = await configureAdapter('stripe', tenantId, environmentId);
// Adapter is now configured with credentials from database
```

### PayPal

```json
{
  "client_id": "AXxxx...",
  "client_secret": "EPxxx...",
  "mode": "sandbox"  // or "live"
}
```

### Paymob (Egypt)

```json
{
  "api_key": "ZXlKaGJHY2lPaUpJ...",
  "iframe_id": "123456",
  "integration_id": "789012"
}
```

### Fawry (Egypt)

```json
{
  "merchant_code": "MERCHANT123",
  "security_key": "abc123xyz...",
  "mode": "sandbox"  // or "live"
}
```

## How to Add Gateway Configuration

### Option 1: Via API (Recommended)

```bash
POST /tenants/{tenantId}/payment-gateways
Authorization: Bearer {JWT}
X-Tenant-Id: 1
X-Environment-Id: 1

{
  "code": "stripe",
  "name": "Stripe Payment Gateway",
  "credentials": {
    "secret_key": "sk_test_...",
    "webhook_secret": "whsec_...",
    "api_version": "2024-12-18.acacia"
  },
  "active": true,
  "priority": 1
}
```

### Option 2: Direct Database Insert

```sql
INSERT INTO payment_gateways (
  tenant_id,
  environment_id,
  code,
  name,
  credentials,
  active,
  priority
) VALUES (
  1,  -- Your tenant ID
  1,  -- Environment: 1=dev, 2=staging, 3=prod
  'stripe',
  'Stripe Payment Gateway',
  '{"secret_key": "sk_test_...", "webhook_secret": "whsec_..."}'::jsonb,
  true,
  1
);
```

### Option 3: Seed Script

Add to `scripts/seed-data.ts`:

```typescript
// Seed payment gateways
await db.insert(paymentGateways).values([
  {
    tenantId: 1,
    environmentId: 1, // Development
    code: 'stripe',
    name: 'Stripe',
    credentials: {
      secret_key: 'sk_test_51...',
      webhook_secret: 'whsec_...',
    },
    active: true,
    priority: 1,
  },
  {
    tenantId: 1,
    environmentId: 3, // Production
    code: 'stripe',
    name: 'Stripe Production',
    credentials: {
      secret_key: 'sk_live_51...',
      webhook_secret: 'whsec_...',
    },
    active: true,
    priority: 1,
  },
]);
```

## Benefits

### ✅ Security
- No credentials in environment variables
- No credentials in code or config files
- Encrypted at rest in database
- Different credentials per environment

### ✅ Flexibility
- Change gateway credentials without redeploying
- Enable/disable gateways per tenant
- A/B test different gateways
- Different gateways per tenant

### ✅ Multi-Tenancy
- Each tenant has own gateway configurations
- Different credentials per tenant
- Tenant isolation guaranteed
- Environment-specific configs (dev/staging/prod)

### ✅ Performance
- Configuration caching
- Lazy loading
- Minimal database queries

## Usage Examples

### Processing a Payment

```typescript
// PaymentService automatically loads config from database
const result = await paymentService.processPayment({
  tenant_id: 1,
  environment_id: 1,
  gateway_code: 'stripe',  // Config loaded automatically
  amount: '99.99',
  currency_code: 'USD',
  // ... other payment data
});
```

### Behind the Scenes

```typescript
// 1. Load config from database (with caching)
const config = await gatewayConfigService.getGatewayConfig(
  tenantId,
  environmentId,
  'stripe'
);

// 2. Configure adapter dynamically
stripeAdapter.configure({
  secretKey: config.credentials.secret_key,
  webhookSecret: config.credentials.webhook_secret,
});

// 3. Process payment
const result = await stripeAdapter.processPayment(data);
```

## Configuration Caching

```typescript
// Cache key: "{tenantId}-{environmentId}-{gatewayCode}"
// Example: "1-1-stripe"

// Clear cache when updating credentials
gatewayConfigService.clearCache(tenantId, environmentId, gatewayCode);

// Or clear all
gatewayConfigService.clearCache();
```

## Environment-Specific Configuration

```
Tenant 1
├── Development (env_id: 1)
│   ├── Stripe (sandbox keys)
│   ├── PayPal (sandbox keys)
│   └── Paymob (test keys)
├── Staging (env_id: 2)
│   ├── Stripe (test keys)
│   └── PayPal (sandbox keys)
└── Production (env_id: 3)
    ├── Stripe (live keys)
    ├── PayPal (live keys)
    ├── Paymob (production keys)
    └── Fawry (production keys)
```

## Migration from Environment Variables

### Before (❌ Don't do this):
```typescript
// apps/payment-service/src/adapters/stripe.adapter.ts
constructor() {
  this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY);  // BAD!
}
```

### After (✅ Correct way):
```typescript
// apps/payment-service/src/adapters/stripe.adapter.ts
configure(config: StripeConfig): void {
  this.stripe = new Stripe(config.secretKey);  // GOOD!
}

// apps/payment-service/src/payment.service.ts
const adapter = await this.configureAdapter('stripe', tenantId, environmentId);
// Config loaded from database automatically
```

## Security Best Practices

1. **Encrypt Credentials in Database**:
   ```sql
   -- Use PostgreSQL encryption
   CREATE EXTENSION IF NOT EXISTS pgcrypto;
   
   -- Encrypt sensitive fields
   UPDATE payment_gateways
   SET credentials = pgp_sym_encrypt(credentials::text, 'encryption_key')::jsonb;
   ```

2. **Use Secrets Management**:
   - Store master encryption key in AWS Secrets Manager
   - Or use HashiCorp Vault
   - Or use environment-specific KMS

3. **Audit Access**:
   ```sql
   -- Log who accesses gateway configs
   CREATE TABLE gateway_access_log (
     id BIGSERIAL PRIMARY KEY,
     tenant_id BIGINT,
     gateway_code VARCHAR(50),
     accessed_by VARCHAR(255),
     accessed_at TIMESTAMPTZ DEFAULT NOW()
   );
   ```

4. **Rate Limiting**:
   - Limit config access per tenant
   - Prevent credential scraping
   - Monitor suspicious access patterns

## Testing

### Development Environment

```bash
# Use test credentials in development
INSERT INTO payment_gateways (tenant_id, environment_id, code, credentials)
VALUES (1, 1, 'stripe', '{
  "secret_key": "sk_test_...",
  "webhook_secret": "whsec_test_..."
}'::jsonb);
```

### Test Cards (Stripe)

```
Success: 4242 4242 4242 4242
Decline: 4000 0000 0000 0002
Auth Required: 4000 0025 0000 3155
```

### PayPal Sandbox

```
Buyer: sb-buyer@personal.example.com
Seller: sb-seller@business.example.com
```

## Troubleshooting

### Adapter Not Configured Error

```
Error: Stripe adapter not configured. Call configure() first.
```

**Solution**: Ensure gateway exists in database:

```sql
SELECT * FROM payment_gateways
WHERE tenant_id = 1 AND environment_id = 1 AND code = 'stripe' AND active = true;
```

### Invalid Credentials

```
Error: Gateway stripe not configured for tenant 1 environment 1
```

**Solution**: Check credentials in database:

```sql
SELECT credentials FROM payment_gateways
WHERE tenant_id = 1 AND code = 'stripe';
```

### Cache Issues

```typescript
// Clear cache after updating credentials
gatewayConfigService.clearCache(tenantId, environmentId, 'stripe');
```

## Summary

✅ **All adapters now use `HttpModule` from `@nestjs/axios`**  
✅ **No `process.env` in any adapter**  
✅ **All configurations loaded from database**  
✅ **Multi-tenant and environment-specific**  
✅ **Configuration caching for performance**  
✅ **Secure and flexible**  

**Next Steps**:
1. Create gateway configurations in database
2. Test payment processing
3. Set up production credentials
4. Configure monitoring alerts

---

**Last Updated**: January 8, 2026  
**Version**: 2.0.0 (Database-driven configuration)
