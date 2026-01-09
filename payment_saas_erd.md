```mermaid
erDiagram
    TENANTS ||--o{ TENANT_USERS : has
    TENANTS ||--o{ PLANS : creates
    TENANTS ||--o{ CUSTOMERS : manages
    TENANTS ||--o{ PAYMENT_GATEWAYS : configures
    TENANTS ||--o{ TAX_CONFIGURATIONS : sets
    TENANTS ||--o{ INVOICE_TEMPLATES : designs
    TENANTS ||--o{ CURRENCY_CONFIGURATIONS : defines
    
    PLANS ||--o{ PLAN_FEATURES : contains
    PLANS ||--o{ PLAN_MODULES : includes
    PLANS ||--o{ PLAN_PRICING : "priced in"
    PLANS ||--o{ SUBSCRIPTIONS : "subscribed via"
    
    MODULES ||--o{ PLAN_MODULES : "available in"
    
    FEATURES ||--o{ PLAN_FEATURES : "defined in"
    
    ENVIRONMENTS ||--o{ FEATURES : "contains"
    ENVIRONMENTS ||--o{ MODULES : "contains"
    ENVIRONMENTS ||--o{ PLANS : "contains"
    ENVIRONMENTS ||--o{ SUBSCRIPTIONS : "active in"
    ENVIRONMENTS ||--o{ PAYMENT_GATEWAYS : "configured for"
    
    PLAN_PRICING }o--|| LOOKUPS : "denominated in"
    PLAN_PRICING }o--|| LOOKUPS : "billed as"
    
    CUSTOMERS ||--o{ PAYMENT_METHODS : stores
    CUSTOMERS ||--o{ WALLETS : owns
    CUSTOMERS ||--o{ SUBSCRIPTIONS : subscribes
    CUSTOMERS ||--o{ INVOICES : receives
    CUSTOMERS ||--o{ TRANSACTIONS : performs
    CUSTOMERS }o--|| LOOKUPS : "located in"
    
    WALLETS ||--o{ WALLET_TRANSACTIONS : records
    WALLETS }o--|| LOOKUPS : "currency"
    WALLETS }o--|| LOOKUPS : "type"
    
    WALLET_TRANSACTIONS }o--|| LOOKUPS : "transaction_type"
    WALLET_TRANSACTIONS }o--|| LOOKUPS : "status"
    WALLET_TRANSACTIONS }o--|| SUBSCRIPTIONS : "pays for"
    WALLET_TRANSACTIONS }o--|| INVOICES : "pays for"
    
    SUBSCRIPTIONS }o--|| PLANS : "based on"
    SUBSCRIPTIONS ||--o{ SUBSCRIPTION_ITEMS : contains
    SUBSCRIPTIONS ||--o{ SUBSCRIPTION_HISTORY : tracks
    SUBSCRIPTIONS }o--|| LOOKUPS : "has status"
    
    SUBSCRIPTION_ITEMS }o--|| PLAN_FEATURES : references
    SUBSCRIPTION_ITEMS }o--|| MODULES : activates
    
    PAYMENT_METHODS }o--|| LOOKUPS : "of type"
    PAYMENT_METHODS }o--|| PAYMENT_GATEWAYS : "processed by"
    
    TRANSACTIONS }o--|| PAYMENT_METHODS : "paid via"
    TRANSACTIONS }o--|| PAYMENT_GATEWAYS : "processed through"
    TRANSACTIONS }o--|| SUBSCRIPTIONS : "related to"
    TRANSACTIONS }o--|| INVOICES : "pays for"
    TRANSACTIONS }o--|| LOOKUPS : "has status"
    TRANSACTIONS }o--|| LOOKUPS : "in currency"
    
    INVOICES }o--|| SUBSCRIPTIONS : "bills for"
    INVOICES }o--|| INVOICE_TEMPLATES : "uses template"
    INVOICES ||--o{ INVOICE_LINE_ITEMS : contains
    INVOICES }o--|| LOOKUPS : "has status"
    INVOICES }o--|| TAX_CONFIGURATIONS : "applies tax"
    INVOICES }o--|| LOOKUPS : "in currency"
    
    TAX_CONFIGURATIONS }o--|| LOOKUPS : "applies to"
    TAX_CONFIGURATIONS }o--|| LOOKUPS : "of type"
    
    PAYMENT_GATEWAYS }o--|| LOOKUPS : "of type"
    
    WEBHOOK_EVENTS }o--|| TENANTS : "belongs to"
    WEBHOOK_EVENTS }o--|| LOOKUPS : "of type"
    WEBHOOK_EVENTS ||--o{ WEBHOOK_DELIVERIES : triggers
    
    LOOKUP_TYPES ||--o{ LOOKUPS : categorizes

    TENANTS {
        bigint id PK
        uuid uuid UK
        string name
        string subdomain UK
        string email
        string logo_url
        json settings
        boolean active
        string admin_keycloak_user_id
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    TENANT_USERS {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        string keycloak_user_id UK
        string user_type
        json user_metadata
        boolean active
        timestamptz last_login
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    CUSTOMERS {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        string external_id UK
        string email UK
        string first_name
        string last_name
        string company_name
        string phone
        string address_line1
        string address_line2
        string city
        string state
        string postal_code
        bigint country_id FK
        string tax_id
        boolean tax_exempt
        json metadata
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    PLANS {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        bigint environment_id FK
        string name
        string slug UK
        text description
        boolean active
        integer trial_days
        boolean require_payment_method
        json metadata
        integer version
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    PLAN_PRICING {
        bigint id PK
        uuid uuid UK
        bigint plan_id FK
        bigint currency_id FK
        bigint billing_period_id FK
        decimal amount
        decimal setup_fee
        boolean active
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    PLAN_FEATURES {
        bigint id PK
        uuid uuid UK
        bigint plan_id FK
        bigint feature_id FK
        string value
        integer limit
        boolean unlimited
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    FEATURES {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        bigint environment_id FK
        string name
        string key UK
        string description
        string value_type
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    MODULES {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        bigint environment_id FK
        string name
        string key UK
        text description
        boolean active
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    PLAN_MODULES {
        bigint id PK
        uuid uuid UK
        bigint plan_id FK
        bigint module_id FK
        decimal additional_cost
        bigint currency_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    SUBSCRIPTIONS {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        bigint environment_id FK
        bigint customer_id FK
        bigint plan_id FK
        bigint status_id FK
        bigint billing_period_id FK
        bigint currency_id FK
        decimal amount
        date trial_ends_at
        date current_period_start
        date current_period_end
        date cancelled_at
        date ended_at
        boolean auto_renew
        json metadata
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    SUBSCRIPTION_ITEMS {
        bigint id PK
        uuid uuid UK
        bigint subscription_id FK
        bigint plan_feature_id FK
        bigint module_id FK
        integer quantity
        decimal amount
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    SUBSCRIPTION_HISTORY {
        bigint id PK
        uuid uuid UK
        bigint subscription_id FK
        bigint from_plan_id FK
        bigint to_plan_id FK
        string action
        decimal proration_amount
        text notes
        timestamptz occurred_at
        string created_by
    }
    
    PAYMENT_METHODS {
        bigint id PK
        uuid uuid UK
        bigint customer_id FK
        bigint payment_method_type_id FK
        bigint payment_gateway_id FK
        string gateway_token
        string last_four
        string brand
        integer exp_month
        integer exp_year
        boolean is_default
        boolean active
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    WALLETS {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        bigint customer_id FK
        bigint currency_id FK
        bigint wallet_type_id FK
        string wallet_address
        decimal balance
        decimal reserved_balance
        decimal available_balance
        boolean is_default
        boolean active
        json metadata
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    WALLET_TRANSACTIONS {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        bigint wallet_id FK
        bigint transaction_type_id FK
        bigint status_id FK
        bigint related_subscription_id FK
        bigint related_invoice_id FK
        bigint related_transaction_id FK
        string reference_id UK
        decimal amount
        decimal fee
        decimal net_amount
        decimal balance_before
        decimal balance_after
        text description
        json metadata
        timestamptz processed_at
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    PAYMENT_GATEWAYS {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        bigint gateway_type_id FK
        bigint environment_id FK
        string name
        json credentials
        json settings
        boolean active
        integer priority
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    TRANSACTIONS {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        bigint customer_id FK
        bigint subscription_id FK
        bigint invoice_id FK
        bigint payment_method_id FK
        bigint payment_gateway_id FK
        bigint status_id FK
        bigint currency_id FK
        string gateway_transaction_id
        decimal amount
        decimal fee
        decimal net_amount
        text description
        json metadata
        timestamptz processed_at
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    INVOICES {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        bigint customer_id FK
        bigint subscription_id FK
        bigint invoice_template_id FK
        bigint status_id FK
        bigint currency_id FK
        bigint tax_configuration_id FK
        string invoice_number UK
        decimal subtotal
        decimal tax_amount
        decimal total
        boolean tax_inclusive
        date due_date
        date paid_at
        json metadata
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    INVOICE_LINE_ITEMS {
        bigint id PK
        uuid uuid UK
        bigint invoice_id FK
        string description
        integer quantity
        decimal unit_price
        decimal amount
        json metadata
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    INVOICE_TEMPLATES {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        string name
        text html_template
        text css_styles
        boolean active
        boolean is_default
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    TAX_CONFIGURATIONS {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        bigint environment_id FK
        bigint country_id FK
        bigint tax_type_id FK
        string name
        decimal rate
        boolean active
        date effective_from
        date effective_to
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    CURRENCY_CONFIGURATIONS {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        bigint environment_id FK
        bigint currency_id FK
        boolean is_default
        decimal exchange_rate
        timestamptz rate_updated_at
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    ENVIRONMENTS {
        bigint id PK
        uuid uuid UK
        string name UK
        string key UK
        string description
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    WEBHOOK_EVENTS {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        bigint event_type_id FK
        string resource_type
        bigint resource_id
        json payload
        timestamptz created_at
        string created_by
    }
    
    WEBHOOK_DELIVERIES {
        bigint id PK
        uuid uuid UK
        bigint webhook_event_id FK
        string endpoint_url
        integer attempt_number
        integer response_status
        text response_body
        boolean success
        timestamptz delivered_at
        timestamptz created_at
        string created_by
    }
    
    AUDIT_LOGS {
        bigint id PK
        uuid uuid UK
        bigint tenant_id FK
        string keycloak_user_id
        string user_type
        string action
        string resource_type
        bigint resource_id
        json old_values
        json new_values
        string ip_address
        string user_agent
        timestamptz created_at
    }
    
    LOOKUP_TYPES {
        bigint id PK
        uuid uuid UK
        string name UK
        string key UK
        text description
        boolean system_defined
        boolean active
        int sort_order
        json metadata
        bigint parent_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
    
    LOOKUPS {
        bigint id PK
        uuid uuid UK
        bigint lookup_type_id FK
        string code UK
        string display_name
        integer sort_order
        bigint parent_id FK
        boolean active
        json metadata
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        string created_by
        string updated_by
        string deleted_by
    }
```

---

## Database Schema Documentation

### Primary Key Strategy
- **Type**: `bigint` (auto-incrementing)
- **Purpose**: Internal database operations, optimal join performance
- **Indexing**: Automatically indexed as primary key

### UUID Strategy
- **Type**: `uuid` (v4 recommended)
- **Purpose**: Public-facing identifiers, API references
- **Benefit**: Security through obscurity, no sequential exposure
- **Indexing**: Unique index for fast lookups

### Timestamp Strategy
- **Type**: `timestamptz` (timestamp with timezone)
- **Purpose**: Accurate time tracking across regions
- **Fields**:
  - `created_at`: Record creation time
  - `updated_at`: Last modification time
  - `deleted_at`: Soft delete timestamp (NULL = not deleted)

### Authentication & Authorization Strategy
- **Keycloak Integration**: All user authentication and authorization handled by Keycloak
- **No Local Users**: User credentials, roles, and permissions managed externally
- **Tenant Users**: `TENANT_USERS` table tracks which Keycloak users belong to which tenants
- **User Types**: Flexible user categorization (e.g., 'admin', 'manager', 'viewer', 'customer_service')
- **Admin Management**: Each tenant has an `admin_keycloak_user_id` for tenant administration

### Audit Trail Strategy
All entities include comprehensive audit tracking:
- **created_by**: Keycloak user ID who created the record (string)
- **updated_by**: Keycloak user ID who last modified the record (string)
- **deleted_by**: Keycloak user ID who soft-deleted the record (string)
- **keycloak_user_id**: External authentication identifier from Keycloak
- **user_type**: Classification of user role/type within the tenant

### Soft Delete Pattern
- Records are never physically deleted (except for GDPR compliance)
- `deleted_at` IS NULL = active record
- `deleted_at` IS NOT NULL = soft-deleted record
- Indexes should include `WHERE deleted_at IS NULL` for performance

### Recommended Indexes
```sql
-- UUID indexes for all tables
CREATE UNIQUE INDEX idx_{table}_uuid ON {table}(uuid) WHERE deleted_at IS NULL;

-- Tenant isolation indexes (all tenant-scoped tables)
CREATE INDEX idx_{table}_tenant_id ON {table}(tenant_id) WHERE deleted_at IS NULL;

-- Keycloak user indexes for TENANT_USERS
CREATE UNIQUE INDEX idx_tenant_users_keycloak_tenant 
  ON tenant_users(keycloak_user_id, tenant_id) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_tenant_users_tenant 
  ON tenant_users(tenant_id) 
  WHERE deleted_at IS NULL AND active = true;
CREATE INDEX idx_tenant_users_user_type 
  ON tenant_users(tenant_id, user_type) 
  WHERE deleted_at IS NULL;

-- Audit log indexes
CREATE INDEX idx_audit_logs_tenant_user 
  ON audit_logs(tenant_id, keycloak_user_id, created_at DESC);
CREATE INDEX idx_audit_logs_resource 
  ON audit_logs(tenant_id, resource_type, resource_id);
CREATE INDEX idx_audit_logs_action 
  ON audit_logs(tenant_id, action, created_at DESC);

-- Status/lookup indexes for critical tables
CREATE INDEX idx_subscriptions_status 
  ON subscriptions(status_id, tenant_id) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_transactions_status 
  ON transactions(status_id, tenant_id) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_invoices_status 
  ON invoices(status_id, tenant_id) 
  WHERE deleted_at IS NULL;

-- Foreign key indexes
CREATE INDEX idx_{table}_{fk_column} 
  ON {table}({fk_column}) 
  WHERE deleted_at IS NULL;

-- Composite indexes for common queries
CREATE INDEX idx_{table}_tenant_created 
  ON {table}(tenant_id, created_at DESC) 
  WHERE deleted_at IS NULL;

-- Environment-based indexes for scoped entities
CREATE INDEX idx_plans_tenant_env 
  ON plans(tenant_id, environment_id) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_subscriptions_tenant_env 
  ON subscriptions(tenant_id, environment_id) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_features_tenant_env 
  ON features(tenant_id, environment_id) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_modules_tenant_env 
  ON modules(tenant_id, environment_id) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_payment_gateways_tenant_env 
  ON payment_gateways(tenant_id, environment_id) 
  WHERE deleted_at IS NULL;

-- Lookup indexes for countries and currencies
CREATE INDEX idx_lookups_type_code 
  ON lookups(lookup_type_id, code) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_lookups_type_active 
  ON lookups(lookup_type_id, active) 
  WHERE deleted_at IS NULL;

-- Wallet indexes
CREATE INDEX idx_wallets_customer 
  ON wallets(customer_id, active) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_wallets_tenant_currency 
  ON wallets(tenant_id, currency_id) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_wallets_address 
  ON wallets(wallet_address) 
  WHERE deleted_at IS NULL AND wallet_address IS NOT NULL;
CREATE UNIQUE INDEX idx_wallets_customer_currency_type 
  ON wallets(customer_id, currency_id, wallet_type_id) 
  WHERE deleted_at IS NULL AND active = true;

-- Wallet transaction indexes
CREATE INDEX idx_wallet_transactions_wallet 
  ON wallet_transactions(wallet_id, created_at DESC) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_wallet_transactions_tenant 
  ON wallet_transactions(tenant_id, created_at DESC) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_wallet_transactions_type_status 
  ON wallet_transactions(transaction_type_id, status_id) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_wallet_transactions_reference 
  ON wallet_transactions(reference_id) 
  WHERE deleted_at IS NULL;
CREATE INDEX idx_wallet_transactions_related 
  ON wallet_transactions(related_subscription_id, related_invoice_id) 
  WHERE deleted_at IS NULL;
```

### Constraints & Validation
- **Email**: Format validation, lowercase storage
- **Subdomain**: Alphanumeric + hyphens, lowercase, unique globally
- **Slug**: URL-safe, unique per tenant + environment
- **External IDs**: Unique per tenant
- **Invoice Numbers**: Sequential, unique per tenant + environment
- **Keycloak User ID**: Required, must be valid identifier from Keycloak
- **User Type**: Enum validation (admin, manager, viewer, support, billing, etc.)
- **Tenant Admin**: Each tenant must have at least one active admin user
- **Unique Tenant User**: Keycloak user can only be assigned to a tenant once (unique constraint on keycloak_user_id + tenant_id)
- **Environment Isolation**: Plans, features, modules must be unique per tenant + environment
- **Currency/Country Codes**: Must reference valid lookup codes (ISO standards)
- **Wallet Uniqueness**: One active wallet per customer per currency per wallet type
- **Wallet Balance**: Balance must always be >= 0 (non-negative constraint)
- **Available Balance**: Calculated field: `available_balance = balance - reserved_balance`
- **Transaction Reference**: Each wallet transaction must have unique reference_id
- **Balance Tracking**: Each transaction records `balance_before` and `balance_after` for audit trail

### Lookup System Architecture
The system uses a flexible lookup table pattern instead of separate tables for each lookup type:

**LOOKUP_TYPES** stores categories:
- `gateway_types` - Payment gateway types (Stripe, PayPal, Paymob, Fawry)
- `payment_method_types` - Payment method types (Credit Card, Debit Card, Bank Transfer)
- `subscription_status` - Subscription statuses (Active, Trial, Cancelled, Expired, Paused)
- `transaction_status` - Transaction statuses (Pending, Completed, Failed, Refunded)
- `invoice_status` - Invoice statuses (Draft, Pending, Paid, Overdue, Void)
- `tax_types` - Tax types (VAT, GST, Sales Tax)
- `event_types` - Webhook event types (payment.success, subscription.created, etc.)
- `billing_periods` - Billing periods (Weekly, Monthly, Quarterly, Yearly)
- `countries` - Country codes and names (ISO 3166-1 alpha-2)
- `currencies` - Currency codes, symbols, decimal places (ISO 4217) - Supports both fiat (USD, EUR) and crypto (BTC, ETH, USDT)
- `wallet_types` - Wallet types (Fiat, Crypto, Credit, Prepaid, Escrow)
- `wallet_transaction_types` - Wallet transaction types (Deposit, Withdrawal, Transfer, Payment, Refund, Fee, Adjustment)

**LOOKUPS** stores individual values:
- References `lookup_type_id` to categorize
- `code`: Unique identifier (e.g., 'stripe', 'active', 'pending')
- `display_name`: Human-readable name
- `metadata`: Additional attributes (e.g., `{"days": 30}` for billing periods)
- `parent_id`: For hierarchical lookups (optional)
- `sort_order`: Display ordering

**Example Usage:**
```sql
-- Lookup Types
INSERT INTO lookup_types (id, uuid, name, key, description, system_defined) VALUES
  (1, gen_random_uuid(), 'Gateway Types', 'gateway_types', 'Payment gateway providers', true),
  (2, gen_random_uuid(), 'Countries', 'countries', 'ISO 3166-1 country codes', true),
  (3, gen_random_uuid(), 'Currencies', 'currencies', 'ISO 4217 currency codes', true);

-- Gateway Lookups
INSERT INTO lookups (id, uuid, lookup_type_id, code, display_name, sort_order, metadata) VALUES
  (1, gen_random_uuid(), 1, 'stripe', 'Stripe', 1, '{"supports_webhooks": true}'),
  (2, gen_random_uuid(), 1, 'paypal', 'PayPal', 2, '{"supports_webhooks": true}'),
  (3, gen_random_uuid(), 1, 'paymob', 'Paymob', 3, '{"region": "MENA"}');

-- Country Lookups
INSERT INTO lookups (id, uuid, lookup_type_id, code, display_name, sort_order, metadata) VALUES
  (10, gen_random_uuid(), 2, 'US', 'United States', 1, '{"iso3": "USA", "region": "Americas"}'),
  (11, gen_random_uuid(), 2, 'GB', 'United Kingdom', 2, '{"iso3": "GBR", "region": "Europe"}'),
  (12, gen_random_uuid(), 2, 'EG', 'Egypt', 3, '{"iso3": "EGY", "region": "Middle East"}');

-- Currency Lookups (Fiat)
INSERT INTO lookups (id, uuid, lookup_type_id, code, display_name, sort_order, metadata) VALUES
  (20, gen_random_uuid(), 3, 'USD', 'US Dollar', 1, '{"symbol": "$", "decimal_places": 2, "type": "fiat"}'),
  (21, gen_random_uuid(), 3, 'GBP', 'British Pound', 2, '{"symbol": "£", "decimal_places": 2, "type": "fiat"}'),
  (22, gen_random_uuid(), 3, 'EUR', 'Euro', 3, '{"symbol": "€", "decimal_places": 2, "type": "fiat"}'),
  (23, gen_random_uuid(), 3, 'EGP', 'Egyptian Pound', 4, '{"symbol": "E£", "decimal_places": 2, "type": "fiat"}');

-- Currency Lookups (Crypto)
INSERT INTO lookups (id, uuid, lookup_type_id, code, display_name, sort_order, metadata) VALUES
  (30, gen_random_uuid(), 3, 'BTC', 'Bitcoin', 10, '{"symbol": "₿", "decimal_places": 8, "type": "crypto", "network": "Bitcoin"}'),
  (31, gen_random_uuid(), 3, 'ETH', 'Ethereum', 11, '{"symbol": "Ξ", "decimal_places": 18, "type": "crypto", "network": "Ethereum"}'),
  (32, gen_random_uuid(), 3, 'USDT', 'Tether USD', 12, '{"symbol": "₮", "decimal_places": 6, "type": "stablecoin", "network": "ERC20"}'),
  (33, gen_random_uuid(), 3, 'USDC', 'USD Coin', 13, '{"symbol": "$", "decimal_places": 6, "type": "stablecoin", "network": "ERC20"}');

-- Wallet Type Lookups
INSERT INTO lookups (id, uuid, lookup_type_id, code, display_name, sort_order, metadata) VALUES
  (40, gen_random_uuid(), 4, 'fiat', 'Fiat Wallet', 1, '{"description": "Traditional currency wallet"}'),
  (41, gen_random_uuid(), 4, 'crypto', 'Crypto Wallet', 2, '{"description": "Cryptocurrency wallet"}'),
  (42, gen_random_uuid(), 4, 'credit', 'Credit Wallet', 3, '{"description": "Store credit/loyalty points"}'),
  (43, gen_random_uuid(), 4, 'prepaid', 'Prepaid Wallet', 4, '{"description": "Prepaid balance wallet"}'),
  (44, gen_random_uuid(), 4, 'escrow', 'Escrow Wallet', 5, '{"description": "Held funds for disputes"}');

-- Wallet Transaction Type Lookups
INSERT INTO lookups (id, uuid, lookup_type_id, code, display_name, sort_order, metadata) VALUES
  (50, gen_random_uuid(), 5, 'deposit', 'Deposit', 1, '{"direction": "credit"}'),
  (51, gen_random_uuid(), 5, 'withdrawal', 'Withdrawal', 2, '{"direction": "debit"}'),
  (52, gen_random_uuid(), 5, 'transfer_in', 'Transfer In', 3, '{"direction": "credit"}'),
  (53, gen_random_uuid(), 5, 'transfer_out', 'Transfer Out', 4, '{"direction": "debit"}'),
  (54, gen_random_uuid(), 5, 'payment', 'Payment', 5, '{"direction": "debit"}'),
  (55, gen_random_uuid(), 5, 'refund', 'Refund', 6, '{"direction": "credit"}'),
  (56, gen_random_uuid(), 5, 'fee', 'Fee', 7, '{"direction": "debit"}'),
  (57, gen_random_uuid(), 5, 'adjustment', 'Adjustment', 8, '{"direction": "both"}');
```

### Multi-Wallet & Multi-Currency System

**Wallet Architecture:**
- **Multiple Wallets per Customer**: Customers can have separate wallets for different currencies
- **Multi-Currency Support**: Both fiat (USD, EUR, GBP) and cryptocurrency (BTC, ETH, USDT)
- **Wallet Types**:
  - `fiat` - Traditional currency wallets
  - `crypto` - Cryptocurrency wallets with blockchain addresses
  - `credit` - Store credit and loyalty points
  - `prepaid` - Prepaid balance for services
  - `escrow` - Held funds for disputes or pending transactions
- **Balance Management**:
  - `balance` - Total wallet balance
  - `reserved_balance` - Funds reserved for pending transactions
  - `available_balance` - Balance - Reserved (immediately usable)

**Wallet Transaction Types:**
- `deposit` - Add funds to wallet (credit)
- `withdrawal` - Remove funds from wallet (debit)
- `transfer_in` - Receive transfer from another wallet (credit)
- `transfer_out` - Send transfer to another wallet (debit)
- `payment` - Pay for subscription/invoice (debit)
- `refund` - Refund from payment (credit)
- `fee` - Transaction/service fees (debit)
- `adjustment` - Manual balance adjustments (credit/debit)

**Transaction Flow:**
1. Customer deposits funds → `wallet_transaction` (type: deposit)
2. Balance updated: `balance_before` + `amount` = `balance_after`
3. For payments: Reserve balance → Process payment → Deduct from wallet
4. All transactions maintain complete audit trail with before/after balances

**Use Cases:**
- **Prepaid Subscriptions**: Customers load wallet, auto-deduct for subscriptions
- **Multi-Currency**: Separate wallets for USD, EUR, BTC, etc.
- **Wallet-to-Wallet Transfers**: Move funds between customer wallets
- **Refunds**: Credit refunds directly to wallet instead of payment method
- **Store Credit**: Issue credits for promotions or disputes
- **Crypto Payments**: Accept Bitcoin, Ethereum, stablecoins
- **Balance Tracking**: Complete transaction history with running balances

### JSON Field Usage
- **settings**: Flexible configuration (e.g., theme, notifications)
- **metadata**: Custom fields without schema changes (e.g., billing period days, gateway features, wallet blockchain addresses, transaction hashes)
- **credentials**: Encrypted payment gateway keys
- **permissions**: Role-based permission arrays

### Keycloak Integration
- **User Authentication**: Keycloak handles all login, SSO, MFA
- **User Management**: Users, roles, permissions managed in Keycloak
- **Token Validation**: JWT tokens from Keycloak validated on each request
- **User Sync**: `TENANT_USERS` table syncs Keycloak users to tenants
- **User Types**: Application-specific user categorization beyond Keycloak roles

**User Type Examples:**
- `admin` - Tenant administrator with full access
- `manager` - Can manage subscriptions, plans, invoices
- `viewer` - Read-only access to reports and data
- `support` - Customer service representative
- `billing` - Access to financial and billing data only

**Authentication Flow:**
1. User authenticates with Keycloak
2. Keycloak returns JWT with user ID and roles
3. Application validates JWT signature
4. Application checks `TENANT_USERS` for tenant membership and user_type
5. Application enforces tenant isolation + user type permissions

### Environment-Based Data Isolation
- **Environment Scoping**: Critical entities include `environment_id` for multi-environment support
- **Environment-Scoped Entities**:
  - `PLANS` - Plans specific to dev/staging/prod environments
  - `FEATURES` - Feature flags per environment
  - `MODULES` - Module availability per environment
  - `SUBSCRIPTIONS` - Subscriptions tied to specific environments
  - `PAYMENT_GATEWAYS` - Gateway configurations per environment
  - `TAX_CONFIGURATIONS` - Tax rules per environment
  - `CURRENCY_CONFIGURATIONS` - Exchange rates per environment
- **Environment Isolation**: Data cannot leak between environments
- **Testing Strategy**: Test in dev/staging before promoting to production
- **Configuration Management**: Each environment has isolated settings

**Environment Examples:**
- `development` - Local development and testing
- `staging` - Pre-production testing and QA
- `production` - Live customer data
- `sandbox` - Payment gateway sandbox/test mode
- `uat` - User acceptance testing

### Multi-Tenancy Isolation
- **Tenant ID**: All entities (except lookups, tenant_users, environments) include `tenant_id`
- **Tenant Users**: Users can belong to multiple tenants with different user_types
- **Row-Level Security**: Implement RLS policies in PostgreSQL filtering by `tenant_id` AND `environment_id`
- **Application-Level**: Always filter queries by tenant_id + environment_id from user's context
- **Admin Control**: Each tenant has designated admin(s) who manage tenant settings
- **Data Segregation**: Users only access data within their assigned tenant(s) and environment(s)

### Data Retention Policy
- **Soft Deletes**: Retain for 90 days, then archive
- **Audit Logs**: Retain for 7 years (compliance)
- **Transactions**: Retain indefinitely (financial records)
- **Webhooks**: Retain for 90 days, then purge
- **Sessions**: Retain for 30 days, then purge

### Performance Considerations
- **Partitioning**: Consider partitioning large tables (audit_logs, transactions) by date
- **Archiving**: Move old soft-deleted records to archive tables
- **Materialized Views**: For complex reporting queries
- **Connection Pooling**: Use PgBouncer or similar
- **Read Replicas**: For heavy read workloads

### Security Best Practices
- **Keycloak Authentication**: Centralized identity and access management
- **JWT Validation**: All requests validated against Keycloak public keys
- **No Local Passwords**: Authentication delegated to Keycloak (supports SSO, MFA, social login)
- **Encryption at Rest**: All sensitive fields encrypted
- **Encryption in Transit**: TLS 1.3+ required
- **Token Storage**: Secure vault for payment gateway credentials
- **PII Protection**: GDPR-compliant data handling
- **Audit Everything**: All data changes tracked with Keycloak user IDs
- **Tenant Isolation**: Strict RLS policies enforce data segregation

### Migration Strategy
- **Versioning**: All migrations numbered sequentially
- **Rollback**: Always include down migrations
- **Zero Downtime**: Use blue-green deployments
- **Data Backups**: Before each migration
- **Testing**: Staging environment first

### Naming Conventions
- **Tables**: Plural, snake_case (e.g., `payment_methods`)
- **Columns**: Singular, snake_case (e.g., `customer_id`)
- **Indexes**: `idx_{table}_{columns}` (e.g., `idx_users_email`)
- **Constraints**: `{table}_{column}_{type}` (e.g., `users_email_unique`)
- **Foreign Keys**: `fk_{table}_{referenced_table}` (e.g., `fk_users_tenants`)

**Lookup Foreign Key Conventions:**
All columns ending in `_id` that reference lookup values point to the `lookups` table:
- `status_id` → `lookups.id` (subscription/transaction/invoice status)
- `billing_period_id` → `lookups.id` (weekly, monthly, yearly)
- `payment_method_type_id` → `lookups.id` (card, bank transfer, etc.)
- `gateway_type_id` → `lookups.id` (Stripe, PayPal, etc.)
- `tax_type_id` → `lookups.id` (VAT, GST, etc.)
- `event_type_id` → `lookups.id` (webhook event types)
- `currency_id` → `lookups.id` (USD, GBP, EUR, etc.)
- `country_id` → `lookups.id` (US, GB, EG, etc.)

To query with lookup types:
```sql
-- Get all active subscriptions
SELECT s.* 
FROM subscriptions s
JOIN lookups l ON s.status_id = l.id
WHERE l.code = 'active' AND s.deleted_at IS NULL;

-- Get monthly billing periods
SELECT * 
FROM lookups 
WHERE lookup_type_id = (SELECT id FROM lookup_types WHERE key = 'billing_periods')
  AND code = 'monthly';
```

### Data Types Reference
- **bigint**: 8 bytes, -9,223,372,036,854,775,808 to +9,223,372,036,854,775,807
- **uuid**: 16 bytes, RFC 4122 compliant
- **string**: varchar(255) by default, used for Keycloak user IDs, emails, names
- **timestamptz**: 8 bytes, microsecond precision with timezone
- **decimal**: Variable, exact numeric (for money/percentages)
- **json/jsonb**: Variable, prefer jsonb for indexing and performance
- **text**: Variable, unlimited length string

**Keycloak User ID Storage:**
- Stored as `string` (varchar) not `uuid` to support various Keycloak configurations
- Keycloak can use different ID formats (UUID, username, email, etc.)
- Indexed for fast lookups in `TENANT_USERS` and audit trails

---
