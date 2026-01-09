import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '5432'),
  user: process.env.DATABASE_USER || 'postgres',
  password: process.env.DATABASE_PASSWORD || 'postgres',
  database: process.env.DATABASE_NAME || 'payment_saas',
});

async function seedLookupTypes() {
  console.log('Seeding lookup types...');
  
  const lookupTypes = [
    { name: 'Gateway Types', key: 'gateway_types', description: 'Payment gateway providers', system_defined: true },
    { name: 'Payment Method Types', key: 'payment_method_types', description: 'Payment method types', system_defined: true },
    { name: 'Subscription Status', key: 'subscription_status', description: 'Subscription statuses', system_defined: true },
    { name: 'Transaction Status', key: 'transaction_status', description: 'Transaction statuses', system_defined: true },
    { name: 'Invoice Status', key: 'invoice_status', description: 'Invoice statuses', system_defined: true },
    { name: 'Tax Types', key: 'tax_types', description: 'Tax types', system_defined: true },
    { name: 'Billing Periods', key: 'billing_periods', description: 'Billing periods', system_defined: true },
    { name: 'Event Types', key: 'event_types', description: 'Webhook event types', system_defined: true },
    { name: 'Countries', key: 'countries', description: 'ISO 3166-1 country codes', system_defined: true },
    { name: 'Currencies', key: 'currencies', description: 'ISO 4217 currency codes', system_defined: true },
    { name: 'Wallet Types', key: 'wallet_types', description: 'Wallet types', system_defined: true },
    { name: 'Wallet Transaction Types', key: 'wallet_transaction_types', description: 'Wallet transaction types', system_defined: true },
  ];

  for (const type of lookupTypes) {
    await pool.query(
      `INSERT INTO lookup_types (name, key, description, system_defined, active, sort_order)
       VALUES ($1, $2, $3, $4, true, 0)
       ON CONFLICT (key) DO NOTHING`,
      [type.name, type.key, type.description, type.system_defined]
    );
  }
  
  console.log('Lookup types seeded successfully');
}

async function seedLookups() {
  console.log('Seeding lookups...');
  
  // Get lookup type IDs
  const lookupTypesResult = await pool.query('SELECT id, key FROM lookup_types');
  const lookupTypeMap = new Map(lookupTypesResult.rows.map(row => [row.key, row.id]));
  
  const lookups = [
    // Gateway Types
    { type: 'gateway_types', code: 'stripe', display_name: 'Stripe', sort_order: 1, metadata: { supports_webhooks: true } },
    { type: 'gateway_types', code: 'paypal', display_name: 'PayPal', sort_order: 2, metadata: { supports_webhooks: true } },
    { type: 'gateway_types', code: 'paymob', display_name: 'Paymob', sort_order: 3, metadata: { region: 'MENA' } },
    { type: 'gateway_types', code: 'fawry', display_name: 'Fawry', sort_order: 4, metadata: { region: 'Egypt' } },
    
    // Payment Method Types
    { type: 'payment_method_types', code: 'card', display_name: 'Credit/Debit Card', sort_order: 1 },
    { type: 'payment_method_types', code: 'bank_transfer', display_name: 'Bank Transfer', sort_order: 2 },
    { type: 'payment_method_types', code: 'wallet', display_name: 'Digital Wallet', sort_order: 3 },
    { type: 'payment_method_types', code: 'crypto', display_name: 'Cryptocurrency', sort_order: 4 },
    
    // Subscription Status
    { type: 'subscription_status', code: 'active', display_name: 'Active', sort_order: 1 },
    { type: 'subscription_status', code: 'trial', display_name: 'Trial', sort_order: 2 },
    { type: 'subscription_status', code: 'cancelled', display_name: 'Cancelled', sort_order: 3 },
    { type: 'subscription_status', code: 'expired', display_name: 'Expired', sort_order: 4 },
    { type: 'subscription_status', code: 'paused', display_name: 'Paused', sort_order: 5 },
    
    // Transaction Status
    { type: 'transaction_status', code: 'pending', display_name: 'Pending', sort_order: 1 },
    { type: 'transaction_status', code: 'completed', display_name: 'Completed', sort_order: 2 },
    { type: 'transaction_status', code: 'failed', display_name: 'Failed', sort_order: 3 },
    { type: 'transaction_status', code: 'refunded', display_name: 'Refunded', sort_order: 4 },
    { type: 'transaction_status', code: 'cancelled', display_name: 'Cancelled', sort_order: 5 },
    
    // Invoice Status
    { type: 'invoice_status', code: 'draft', display_name: 'Draft', sort_order: 1 },
    { type: 'invoice_status', code: 'pending', display_name: 'Pending', sort_order: 2 },
    { type: 'invoice_status', code: 'paid', display_name: 'Paid', sort_order: 3 },
    { type: 'invoice_status', code: 'overdue', display_name: 'Overdue', sort_order: 4 },
    { type: 'invoice_status', code: 'void', display_name: 'Void', sort_order: 5 },
    
    // Tax Types
    { type: 'tax_types', code: 'vat', display_name: 'VAT', sort_order: 1 },
    { type: 'tax_types', code: 'gst', display_name: 'GST', sort_order: 2 },
    { type: 'tax_types', code: 'sales_tax', display_name: 'Sales Tax', sort_order: 3 },
    
    // Billing Periods
    { type: 'billing_periods', code: 'weekly', display_name: 'Weekly', sort_order: 1, metadata: { days: 7 } },
    { type: 'billing_periods', code: 'monthly', display_name: 'Monthly', sort_order: 2, metadata: { months: 1 } },
    { type: 'billing_periods', code: 'quarterly', display_name: 'Quarterly', sort_order: 3, metadata: { months: 3 } },
    { type: 'billing_periods', code: 'yearly', display_name: 'Yearly', sort_order: 4, metadata: { months: 12 } },
    
    // Wallet Types
    { type: 'wallet_types', code: 'fiat', display_name: 'Fiat Wallet', sort_order: 1, metadata: { description: 'Traditional currency wallet' } },
    { type: 'wallet_types', code: 'crypto', display_name: 'Crypto Wallet', sort_order: 2, metadata: { description: 'Cryptocurrency wallet' } },
    { type: 'wallet_types', code: 'credit', display_name: 'Credit Wallet', sort_order: 3, metadata: { description: 'Store credit/loyalty points' } },
    { type: 'wallet_types', code: 'prepaid', display_name: 'Prepaid Wallet', sort_order: 4, metadata: { description: 'Prepaid balance wallet' } },
    { type: 'wallet_types', code: 'escrow', display_name: 'Escrow Wallet', sort_order: 5, metadata: { description: 'Held funds for disputes' } },
    
    // Wallet Transaction Types
    { type: 'wallet_transaction_types', code: 'deposit', display_name: 'Deposit', sort_order: 1, metadata: { direction: 'credit' } },
    { type: 'wallet_transaction_types', code: 'withdrawal', display_name: 'Withdrawal', sort_order: 2, metadata: { direction: 'debit' } },
    { type: 'wallet_transaction_types', code: 'transfer_in', display_name: 'Transfer In', sort_order: 3, metadata: { direction: 'credit' } },
    { type: 'wallet_transaction_types', code: 'transfer_out', display_name: 'Transfer Out', sort_order: 4, metadata: { direction: 'debit' } },
    { type: 'wallet_transaction_types', code: 'payment', display_name: 'Payment', sort_order: 5, metadata: { direction: 'debit' } },
    { type: 'wallet_transaction_types', code: 'refund', display_name: 'Refund', sort_order: 6, metadata: { direction: 'credit' } },
    { type: 'wallet_transaction_types', code: 'fee', display_name: 'Fee', sort_order: 7, metadata: { direction: 'debit' } },
    { type: 'wallet_transaction_types', code: 'adjustment', display_name: 'Adjustment', sort_order: 8, metadata: { direction: 'both' } },
  ];
  
  // Currencies - Fiat
  const fiatCurrencies = [
    { code: 'USD', display_name: 'US Dollar', sort_order: 1, metadata: { symbol: '$', decimal_places: 2, type: 'fiat' } },
    { code: 'EUR', display_name: 'Euro', sort_order: 2, metadata: { symbol: '€', decimal_places: 2, type: 'fiat' } },
    { code: 'GBP', display_name: 'British Pound', sort_order: 3, metadata: { symbol: '£', decimal_places: 2, type: 'fiat' } },
    { code: 'EGP', display_name: 'Egyptian Pound', sort_order: 4, metadata: { symbol: 'E£', decimal_places: 2, type: 'fiat' } },
    { code: 'AED', display_name: 'UAE Dirham', sort_order: 5, metadata: { symbol: 'د.إ', decimal_places: 2, type: 'fiat' } },
    { code: 'SAR', display_name: 'Saudi Riyal', sort_order: 6, metadata: { symbol: '﷼', decimal_places: 2, type: 'fiat' } },
  ];
  
  // Currencies - Crypto
  const cryptoCurrencies = [
    { code: 'BTC', display_name: 'Bitcoin', sort_order: 10, metadata: { symbol: '₿', decimal_places: 8, type: 'crypto', network: 'Bitcoin' } },
    { code: 'ETH', display_name: 'Ethereum', sort_order: 11, metadata: { symbol: 'Ξ', decimal_places: 18, type: 'crypto', network: 'Ethereum' } },
    { code: 'USDT', display_name: 'Tether USD', sort_order: 12, metadata: { symbol: '₮', decimal_places: 6, type: 'stablecoin', network: 'ERC20' } },
    { code: 'USDC', display_name: 'USD Coin', sort_order: 13, metadata: { symbol: '$', decimal_places: 6, type: 'stablecoin', network: 'ERC20' } },
  ];
  
  // Countries
  const countries = [
    { code: 'US', display_name: 'United States', sort_order: 1, metadata: { iso3: 'USA', region: 'Americas' } },
    { code: 'GB', display_name: 'United Kingdom', sort_order: 2, metadata: { iso3: 'GBR', region: 'Europe' } },
    { code: 'EG', display_name: 'Egypt', sort_order: 3, metadata: { iso3: 'EGY', region: 'Middle East' } },
    { code: 'AE', display_name: 'United Arab Emirates', sort_order: 4, metadata: { iso3: 'ARE', region: 'Middle East' } },
    { code: 'SA', display_name: 'Saudi Arabia', sort_order: 5, metadata: { iso3: 'SAU', region: 'Middle East' } },
    { code: 'DE', display_name: 'Germany', sort_order: 6, metadata: { iso3: 'DEU', region: 'Europe' } },
    { code: 'FR', display_name: 'France', sort_order: 7, metadata: { iso3: 'FRA', region: 'Europe' } },
  ];
  
  // Add currencies to lookups
  fiatCurrencies.forEach(currency => {
    lookups.push({ type: 'currencies', ...currency });
  });
  
  cryptoCurrencies.forEach(currency => {
    lookups.push({ type: 'currencies', ...currency });
  });
  
  // Add countries to lookups
  countries.forEach(country => {
    lookups.push({ type: 'countries', ...country });
  });
  
  // Insert all lookups
  for (const lookup of lookups) {
    const lookupTypeId = lookupTypeMap.get(lookup.type);
    if (!lookupTypeId) {
      console.warn(`Lookup type not found: ${lookup.type}`);
      continue;
    }
    
    await pool.query(
      `INSERT INTO lookups (lookup_type_id, code, display_name, sort_order, active, metadata)
       VALUES ($1, $2, $3, $4, true, $5)
       ON CONFLICT DO NOTHING`,
      [lookupTypeId, lookup.code, lookup.display_name, lookup.sort_order, JSON.stringify(lookup.metadata || {})]
    );
  }
  
  console.log('Lookups seeded successfully');
}

async function seedEnvironments() {
  console.log('Seeding environments...');
  
  const environments = [
    { name: 'Development', key: 'development', description: 'Development environment' },
    { name: 'Staging', key: 'staging', description: 'Staging environment' },
    { name: 'Production', key: 'production', description: 'Production environment' },
    { name: 'Sandbox', key: 'sandbox', description: 'Sandbox environment for testing payment gateways' },
    { name: 'UAT', key: 'uat', description: 'User Acceptance Testing environment' },
  ];
  
  for (const env of environments) {
    await pool.query(
      `INSERT INTO environments (name, key, description)
       VALUES ($1, $2, $3)
       ON CONFLICT (key) DO NOTHING`,
      [env.name, env.key, env.description]
    );
  }
  
  console.log('Environments seeded successfully');
}

async function seedTestData() {
  console.log('Seeding test data...');
  
  // Create test tenant
  const tenantResult = await pool.query(
    `INSERT INTO tenants (name, subdomain, email, admin_keycloak_user_id, active, created_by)
     VALUES ($1, $2, $3, $4, true, 'system')
     ON CONFLICT (subdomain) DO NOTHING
     RETURNING id`,
    ['Test Company', 'test', 'admin@test.local', 'admin-test-user']
  );
  
  if (tenantResult.rows.length === 0) {
    console.log('Test tenant already exists');
    return;
  }
  
  const tenantId = tenantResult.rows[0].id;
  console.log(`Test tenant created with ID: ${tenantId}`);
  
  // Get environment IDs
  const envResult = await pool.query(`SELECT id, key FROM environments WHERE key = 'development'`);
  const developmentEnvId = envResult.rows[0]?.id;
  
  // Get currency and billing period IDs
  const currencyResult = await pool.query(`
    SELECT l.id FROM lookups l 
    JOIN lookup_types lt ON l.lookup_type_id = lt.id 
    WHERE lt.key = 'currencies' AND l.code = 'USD'
  `);
  const usdCurrencyId = currencyResult.rows[0]?.id;
  
  const billingPeriodResult = await pool.query(`
    SELECT l.id FROM lookups l 
    JOIN lookup_types lt ON l.lookup_type_id = lt.id 
    WHERE lt.key = 'billing_periods' AND l.code = 'monthly'
  `);
  const monthlyBillingId = billingPeriodResult.rows[0]?.id;
  
  // Create test plans
  const plans = [
    { name: 'Basic Plan', slug: 'basic', description: 'Basic features for startups', trial_days: 14 },
    { name: 'Pro Plan', slug: 'pro', description: 'Advanced features for growing businesses', trial_days: 30 },
    { name: 'Enterprise Plan', slug: 'enterprise', description: 'Full features for large enterprises', trial_days: 0 },
  ];
  
  for (const plan of plans) {
    const planResult = await pool.query(
      `INSERT INTO plans (tenant_id, environment_id, name, slug, description, trial_days, active, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, true, 'system')
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [tenantId, developmentEnvId, plan.name, plan.slug, plan.description, plan.trial_days]
    );
    
    if (planResult.rows.length > 0) {
      const planId = planResult.rows[0].id;
      
      // Add pricing
      const amounts = { 'basic': '29.99', 'pro': '99.99', 'enterprise': '499.99' };
      await pool.query(
        `INSERT INTO plan_pricing (plan_id, currency_id, billing_period_id, amount, active, created_by)
         VALUES ($1, $2, $3, $4, true, 'system')
         ON CONFLICT DO NOTHING`,
        [planId, usdCurrencyId, monthlyBillingId, amounts[plan.slug]]
      );
    }
  }
  
  console.log('Test data seeded successfully');
}

async function main() {
  try {
    console.log('Starting database seed...');
    
    await seedLookupTypes();
    await seedLookups();
    await seedEnvironments();
    await seedTestData();
    
    console.log('Database seed completed successfully!');
  } catch (error) {
    console.error('Error seeding database:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

main();
