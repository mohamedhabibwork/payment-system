# Product Requirements Document (PRD)
## Payment & Subscription Management SaaS

### 1. Executive Summary

**Product Name:** Payment & Subscription Management Platform

**Purpose:** A comprehensive SaaS solution that provides unified payment processing, subscription management, invoicing, and multi-gateway integration for businesses of all sizes.

**Target Users:** 
- SaaS companies
- E-commerce platforms
- Subscription-based businesses
- Digital service providers

### 2. Product Overview

The platform serves as a central hub for managing all payment-related operations, supporting multiple payment gateways, currencies, tax configurations, and subscription models. It abstracts the complexity of different payment providers while offering advanced features like automated billing, plan management, and customizable invoicing.

### 3. Core Features

#### 3.1 Payment Gateway Integration
- Support for multiple payment gateways including:
  - Stripe
  - PayPal
  - Paymob
  - Fawry
  - Extensible architecture for adding new gateways
- Unified API interface regardless of underlying gateway
- Automatic gateway failover and retry logic
- Gateway-specific configuration per environment
- Webhook/callback handling for asynchronous payment confirmations

#### 3.2 Subscription Management
- Flexible subscription plans with customizable features
- Support for multiple billing periods:
  - Weekly
  - Monthly
  - Yearly
  - Custom periods (e.g., quarterly, bi-annual)
- Trial period configuration per plan:
  - Trial duration in days
  - Automatic conversion to paid after trial
  - Optional payment method requirement during trial
- Plan upgrades and downgrades:
  - Immediate or end-of-period transitions
  - Proration calculation for mid-cycle changes
  - Credit/debit management for plan changes
- Subscription lifecycle management:
  - Active, paused, cancelled, expired states
  - Automatic renewal handling
  - Grace periods for failed payments
  - Dunning management for payment recovery

#### 3.3 Plan & Module Management
- Hierarchical plan structure with features and modules
- Plan attributes:
  - Name, description, pricing
  - Billing periods
  - Feature limits (API calls, users, storage, etc.)
  - Associated modules
- Module system:
  - Enable/disable specific functionality
  - Module-level pricing add-ons
  - Cross-plan module availability
- Feature flags and entitlements per plan
- Plan versioning and migration support

#### 3.4 Tax Management
- Country-based tax configuration
- Tax calculation modes:
  - Tax-included pricing
  - Tax-excluded pricing (tax added at checkout)
- Support for multiple tax types:
  - VAT (Value Added Tax)
  - GST (Goods and Services Tax)
  - Sales Tax
- Tax rate management per country/region
- Tax exemption handling for eligible customers
- Tax reporting and compliance features

#### 3.5 Multi-Currency Support
- Support for multiple currencies across all operations
- Currency configuration per:
  - Plan pricing
  - Payment gateway
  - Customer preference
- Real-time or scheduled exchange rate updates
- Currency conversion handling for reports
- Display currency vs settlement currency management

#### 3.6 Invoice Generation
- Automatic invoice generation for:
  - Subscription charges
  - One-time payments
  - Upgrades/downgrades
  - Refunds and credits
- Customizable invoice templates:
  - HTML/CSS template editor
  - Dynamic fields (company logo, customer details, line items)
  - Multi-language support
  - PDF generation
- Invoice numbering schemes:
  - Sequential numbering
  - Custom prefixes/suffixes
  - Per-environment numbering
- Invoice delivery:
  - Email notifications
  - Customer portal access
  - API retrieval

#### 3.7 Transaction Management
- Comprehensive transaction logging:
  - Payment attempts
  - Successful transactions
  - Failed transactions
  - Refunds and chargebacks
- Transaction metadata:
  - Gateway reference IDs
  - Customer information
  - Amount, currency, fees
  - Status and timestamps
- Transaction search and filtering
- Export capabilities for accounting systems
- Reconciliation tools

#### 3.8 Automated Payment Processing
- Scheduled payment execution for recurring subscriptions
- Retry logic for failed payments:
  - Configurable retry attempts
  - Exponential backoff strategy
  - Multiple payment method fallback
- Payment method management:
  - Store and tokenize payment methods
  - Support for multiple payment methods per customer
  - Automatic payment method updates (for supported gateways)
- Payment reminders and notifications

#### 3.9 Multi-Wallet & Multi-Currency System
- **Wallet Management**:
  - Multiple wallets per customer (one per currency/type)
  - Support for fiat currencies (USD, EUR, GBP, etc.)
  - Support for cryptocurrencies (BTC, ETH, USDT, USDC)
  - Different wallet types: Fiat, Crypto, Credit, Prepaid, Escrow
- **Wallet Types**:
  - **Fiat Wallets**: Traditional currency balances
  - **Crypto Wallets**: Blockchain-based cryptocurrency balances
  - **Credit Wallets**: Store credit and loyalty points
  - **Prepaid Wallets**: Prepaid balance for services
  - **Escrow Wallets**: Held funds for disputes or pending transactions
- **Balance Management**:
  - Real-time balance tracking
  - Reserved balance for pending transactions
  - Available balance calculation
  - Balance history and audit trail
- **Wallet Transactions**:
  - Deposits: Add funds via payment gateway or crypto transfer
  - Withdrawals: Remove funds to bank or crypto address
  - Transfers: Move funds between wallets (P2P or internal)
  - Payments: Pay for subscriptions and invoices from wallet
  - Refunds: Credit refunds directly to wallet
  - Fees: Transaction and service fees
  - Adjustments: Manual balance corrections with admin approval
- **Transaction Features**:
  - Complete transaction history with before/after balances
  - Unique reference IDs for tracking
  - Related subscriptions and invoices linkage
  - Transaction status tracking (Pending, Completed, Failed, Reversed)
  - Fee calculation and deduction
- **Use Cases**:
  - Prepaid subscriptions (load wallet, auto-deduct)
  - Multi-currency operations (separate wallets per currency)
  - Crypto payment acceptance
  - Store credit and loyalty programs
  - Dispute resolution via escrow
  - Wallet-to-wallet peer transfers
- **Security**:
  - Balance validation (non-negative constraint)
  - Atomic transactions with rollback support
  - Balance reconciliation and audit trails
  - Wallet address validation for crypto
  - Multi-signature support for high-value crypto transactions

### 4. Technical Requirements

#### 4.1 Multi-Environment Support
- Environment configurations:
  - Development
  - Staging
  - Production
  - Sandbox (payment gateway test mode)
  - UAT (User Acceptance Testing)
  - Custom environments
- Environment-specific settings:
  - Payment gateway credentials (sandbox vs live)
  - Database connections
  - Email configurations
  - Feature flags
- **Environment-Scoped Data**:
  - Plans are created per environment (test plans in dev, real plans in prod)
  - Features and modules can be toggled per environment
  - Subscriptions are tied to specific environments
  - Payment gateways configured separately for each environment
  - Tax rules and currency rates per environment
- Environment isolation and data segregation via `environment_id`
- Data cannot leak between environments (strict RLS policies)
- Easy environment switching and promotion workflows
- Test in dev/staging before promoting to production

#### 4.2 Lookup Types & Lookups
- **Centralized Reference Data**: All reference data stored in LOOKUP_TYPES and LOOKUPS tables
- **Flexible Lookup System**: Two-tier structure (types → lookups)
- **Standard Lookup Types**:
  - `gateway_types` - Payment Gateway Types (Stripe, PayPal, Paymob, Fawry)
  - `payment_method_types` - Payment Method Types (Card, Bank Transfer, etc.)
  - `subscription_status` - Subscription Status (Active, Trial, Cancelled, Expired, Paused)
  - `transaction_status` - Transaction Status (Pending, Completed, Failed, Refunded)
  - `invoice_status` - Invoice Status (Draft, Pending, Paid, Overdue, Void)
  - `tax_types` - Tax Types (VAT, GST, Sales Tax)
  - `billing_periods` - Billing Periods (Weekly, Monthly, Quarterly, Yearly)
  - `event_types` - Webhook Event Types (payment.success, subscription.created, etc.)
  - `countries` - **Country Codes (ISO 3166-1 alpha-2)** - US, GB, EG, etc.
  - `currencies` - **Currency Codes (ISO 4217)** - USD, GBP, EUR, EGP, etc.
- **Lookup Properties**:
  - `code` - Unique identifier (e.g., 'USD', 'stripe', 'active')
  - `display_name` - Human-readable name
  - `sort_order` - Display ordering
  - `active` - Enable/disable without deletion
  - `metadata` - JSON field for additional attributes (currency symbols, decimal places, country regions, etc.)
  - `parent_id` - Hierarchical relationships (optional)
- **System vs Custom Lookups**:
  - System-defined lookups (currencies, countries) cannot be deleted
  - Custom lookups (tenant-specific) can be added
- **API for Lookup Management**:
  - GET /api/v1/lookups/{type} - List all lookups of a type
  - POST /api/v1/lookups - Create custom lookup
  - PUT /api/v1/lookups/{id} - Update lookup
  - DELETE /api/v1/lookups/{id} - Soft delete (custom only)

#### 4.3 Data Architecture
Refer to separate ERD document for complete entity relationship diagram.

**Database Schema Strategy:**
- Primary Keys: `bigint` (auto-incrementing integers for performance)
- Secondary UUID: `uuid` field (unique, used for external API references)
- Foreign Keys: `bigint` (references to primary keys)
- Timestamps: `timestamptz` (timestamp with timezone for accurate time tracking across regions)

**Rationale:**
- Bigint primary keys provide better performance for joins and indexing
- UUIDs serve as public identifiers in APIs, enhancing security
- Timestamptz ensures consistent time handling across different timezones

**Authentication Architecture:**
- External authentication via Keycloak (no local user storage)
- TENANT_USERS maps Keycloak users to tenants with user_type classification
- Audit trails track changes by Keycloak user ID (string format)

**Environment Isolation:**
- Critical entities include `environment_id` for multi-environment support
- Plans, features, modules, subscriptions are scoped per environment
- Payment gateway configurations separate for dev/staging/production
- Tax and currency configurations per environment

**Lookup System:**
- Centralized LOOKUP_TYPES and LOOKUPS tables
- Countries and currencies stored as lookups (ISO standards)
- All status codes, types, and reference data in lookups
- Flexible metadata storage via JSON fields

Key entities include:
- Tenants (with admin Keycloak user ID)
- Tenant Users (Keycloak user mapping)
- Plans (environment-scoped)
- Plan Features (environment-scoped)
- Modules (environment-scoped)
- Subscriptions (environment-scoped)
- Customers
- Payment Methods
- **Wallets** (multi-currency, multi-type per customer)
- **Wallet Transactions** (deposits, withdrawals, transfers, payments)
- Transactions (traditional payment gateway transactions)
- Invoices
- Tax Configurations (environment-scoped)
- Currency Configurations (environment-scoped)
- Payment Gateways (environment-scoped)
- Lookups (countries, currencies, wallet types, transaction types, statuses)
- Environments
- Audit Logs

### 5. Authentication & Authorization

#### 5.1 Keycloak Integration
- **Centralized Identity Management**: All authentication handled by Keycloak
- **SSO Support**: Single sign-on across multiple applications
- **MFA/2FA**: Built-in multi-factor authentication
- **Social Login**: Google, Facebook, GitHub, Microsoft, etc.
- **SAML & OIDC**: Enterprise federation protocols
- **Password Policies**: Configurable password rules in Keycloak
- **Session Management**: Centralized session control and timeout
- **User Sync**: TENANT_USERS table syncs Keycloak users to tenants

#### 5.2 User Types
Application-level user classification beyond Keycloak roles:
- **admin** - Tenant administrator with full access to all features
- **manager** - Can manage subscriptions, plans, invoices, customers
- **viewer** - Read-only access to reports and analytics
- **support** - Customer service operations, ticket management
- **billing** - Access to financial data, invoices, transactions only
- **developer** - API access, webhook configuration, integration testing

#### 5.3 Permission Strategy
- **Keycloak Roles**: Define broad access categories (tenant-admin, billing-user, etc.)
- **User Types**: Fine-grained application permissions per tenant
- **Environment Access**: Control which users can access which environments
- **Multi-Tenant Users**: Users can belong to multiple tenants with different user types
- **API Keys**: Scoped to tenant + environment + user type

### 6. API & Integration

#### 6.1 RESTful API
- Comprehensive REST API covering all features
- **API Authentication**:
  - JWT tokens from Keycloak (Bearer authentication)
  - API keys for machine-to-machine communication
  - OAuth 2.0 / OIDC standard protocols
- **Context Headers**:
  - `X-Tenant-ID`: Specify which tenant context
  - `X-Environment`: Specify environment (dev/staging/prod)
  - Validated against user's TENANT_USERS membership
- Rate limiting and throttling per user type
- Webhook support for event notifications
- API versioning (v1, v2, etc.)

#### 6.2 Webhooks & Events
- Event types:
  - Payment succeeded/failed
  - Subscription created/updated/cancelled
  - Invoice generated/paid
  - Customer updated
  - Plan changed
  - **Wallet Events**:
    - `wallet.created` - New wallet created
    - `wallet.balance.updated` - Wallet balance changed
    - `wallet.transaction.deposit` - Funds deposited
    - `wallet.transaction.withdrawal` - Funds withdrawn
    - `wallet.transaction.transfer` - Transfer completed
    - `wallet.transaction.payment` - Payment from wallet
    - `wallet.transaction.refund` - Refund to wallet
    - `wallet.suspended` - Wallet suspended/frozen
    - `wallet.low_balance` - Balance below threshold
    - `crypto.deposit.confirmed` - Crypto deposit confirmed on blockchain
    - `crypto.withdrawal.pending` - Crypto withdrawal initiated
- Configurable webhook endpoints per organization
- Retry logic for failed webhook deliveries
- Webhook signature verification

#### 6.3 SDKs & Libraries
- Official SDKs for popular languages:
  - JavaScript/TypeScript
  - Python
  - PHP
  - Ruby
  - Java
- Code examples and documentation

### 7. User Interface Requirements

#### 7.1 Admin Dashboard
- Overview metrics and KPIs
- Revenue analytics
- Subscription trends
- Failed payment monitoring
- Quick actions panel

#### 7.2 Plan Management Interface
- Visual plan builder
- Feature assignment interface
- Pricing configuration
- Period management

#### 7.3 Customer Portal
- Subscription overview
- Payment history
- Invoice access
- Payment method management
- Plan upgrade/downgrade options
- **Wallet Dashboard**:
  - View all wallets (fiat and crypto)
  - Real-time balance display
  - Add funds to wallet
  - Withdraw funds
  - Transfer between wallets
  - Transaction history per wallet
  - Download wallet statements
  - QR codes for crypto wallet addresses

#### 7.5 Wallet Management Interface
- **Wallet Overview**:
  - List all customer wallets
  - Balance summary across currencies
  - Wallet status indicators (active, suspended, frozen)
  - Quick actions (deposit, withdraw, transfer)
- **Deposit Funds**:
  - Select payment method (card, bank, crypto)
  - Choose amount and currency
  - Payment gateway integration
  - Crypto address generation with QR code
  - Real-time transaction status
- **Withdraw Funds**:
  - Withdrawal to bank account
  - Crypto withdrawal to external address
  - Fee calculation display
  - Withdrawal limits and verification
- **Transfer Funds**:
  - Internal wallet-to-wallet transfers
  - Currency conversion (if different currencies)
  - Instant transfer confirmation
- **Transaction History**:
  - Filterable transaction list (type, date, status)
  - Transaction details modal
  - Export to CSV/PDF
  - Search by reference ID
  - Balance timeline chart

#### 7.4 Invoice Template Designer
- Drag-and-drop template builder
- Preview functionality
- Template versioning
- Variable insertion (customer name, amounts, etc.)

### 8. Reporting & Analytics

#### 8.1 Financial Reports
- Monthly Recurring Revenue (MRR)
- Annual Recurring Revenue (ARR)
- Churn rate
- Customer Lifetime Value (CLV)
- Revenue by plan/country/currency
- **Wallet Analytics**:
  - Total wallet balances across all currencies
  - Wallet transaction volume (deposits, withdrawals, transfers)
  - Wallet utilization rate (active vs inactive wallets)
  - Average wallet balance per customer
  - Currency distribution (fiat vs crypto)
  - Wallet transaction fees revenue
  - Top-up and withdrawal trends
  - Wallet balance aging report

#### 8.2 Operational Reports
- Payment success/failure rates
- Gateway performance comparison
- Subscription lifecycle analysis
- Tax collection by jurisdiction

#### 8.3 Export Capabilities
- CSV, Excel, PDF exports
- Scheduled report generation
- Custom report builder

### 9. Security & Compliance

#### 9.1 Security Measures
- **Keycloak Authentication**: Centralized identity provider with SSO, MFA, social login
- **JWT Validation**: All API requests validate JWT tokens from Keycloak
- **No Local Passwords**: Zero password storage in application database
- **PCI DSS Compliance**: Secure payment method tokenization via payment gateways
- **End-to-End Encryption**: All sensitive data encrypted at rest and in transit
- **Two-Factor Authentication**: Handled by Keycloak (TOTP, SMS, email)
- **User Type-Based Access Control**: Fine-grained permissions via user_type classification
- **Environment Isolation**: Strict RLS policies prevent cross-environment data access
- **Tenant Isolation**: Multi-tenant RLS policies with tenant_id + environment_id filtering
- **Audit Logging**: Complete audit trail with Keycloak user IDs and timestamps

#### 9.2 Compliance
- GDPR compliance
- SOC 2 Type II
- Regional payment regulations
- Tax compliance requirements
- **Wallet Security & Compliance**:
  - AML (Anti-Money Laundering) checks for large transactions
  - KYC (Know Your Customer) verification for withdrawals
  - Transaction monitoring for suspicious activity
  - Daily withdrawal limits (configurable per user type)
  - Multi-signature requirements for large crypto transfers
  - Cold wallet storage for majority of crypto balances
  - Hot wallet insurance coverage
  - Blockchain transaction verification
  - Balance reconciliation and audit trails
  - Regulatory reporting for crypto transactions

### 10. Wallet Transaction Flows

#### 10.1 Deposit Flow
1. Customer initiates deposit to wallet
2. System validates wallet (active, not frozen)
3. For fiat: Redirect to payment gateway
4. For crypto: Generate deposit address with QR code
5. Payment gateway processes transaction (fiat) or blockchain confirms (crypto)
6. Webhook received from gateway/blockchain
7. Create wallet_transaction record (type: deposit, status: pending)
8. Validate transaction (amount, fees)
9. Update wallet balance (balance + amount)
10. Update transaction status to completed
11. Record balance_before and balance_after
12. Send confirmation email/notification
13. Trigger `wallet.transaction.deposit` webhook

#### 10.2 Withdrawal Flow
1. Customer requests withdrawal
2. Validate available balance >= withdrawal amount + fees
3. Reserve balance (move to reserved_balance)
4. Create wallet_transaction (type: withdrawal, status: pending)
5. For fiat: Initiate bank transfer via payment gateway
6. For crypto: Create blockchain transaction
7. Wait for gateway/blockchain confirmation
8. Deduct from balance (balance - amount - fee)
9. Update transaction status to completed
10. Send confirmation notification
11. Trigger `wallet.transaction.withdrawal` webhook

#### 10.3 Payment from Wallet Flow
1. Customer initiates subscription/invoice payment
2. Check available balance >= payment amount
3. Reserve payment amount
4. Create wallet_transaction (type: payment, status: pending)
5. Link to subscription_id or invoice_id
6. Process payment internally
7. Deduct from balance
8. Update subscription/invoice status to paid
9. Update transaction status to completed
10. Generate receipt
11. Send confirmation

#### 10.4 Transfer Flow
1. Sender initiates transfer to another wallet
2. Validate both wallets (active, same tenant)
3. Reserve amount in sender wallet
4. Create two wallet_transactions:
   - Sender: type=transfer_out, status=pending
   - Receiver: type=transfer_in, status=pending
5. Deduct from sender balance
6. Add to receiver balance
7. Update both transactions to completed
8. Link transactions with same reference_id
9. Notify both parties

#### 10.5 Refund Flow
1. Refund initiated (manual or automated)
2. Locate original payment transaction
3. Create wallet_transaction (type: refund, status: pending)
4. Credit wallet balance
5. Link to original invoice/subscription
6. Update transaction status to completed
7. Send refund confirmation

### 11. Performance Requirements

- API response time: < 200ms (95th percentile)
- Payment processing: < 3 seconds
- Wallet transaction processing: < 1 second (internal transfers)
- Crypto deposit confirmation: Variable (depends on blockchain)
- Dashboard load time: < 2 seconds
- System uptime: 99.9%
- Concurrent user support: 10,000+
- Webhook delivery: < 5 seconds
- Wallet balance updates: Real-time (< 100ms)
- Blockchain sync: < 30 seconds for supported networks

### 12. Integration Points

#### 12.1 Third-Party Integrations
- Accounting software (QuickBooks, Xero)
- CRM systems (Salesforce, HubSpot)
- Email service providers
- Analytics platforms
- Customer support systems

#### 12.2 Data Import/Export
- Bulk customer import
- Subscription migration tools
- Transaction history export
- Plan template import

### 13. Notifications & Communication

#### 13.1 Email Notifications
- Payment confirmations
- Invoice delivery
- Subscription renewal reminders
- Failed payment alerts
- Trial expiration notices
- Plan change confirmations
- **Wallet Notifications**:
  - Deposit confirmation
  - Withdrawal confirmation
  - Transfer receipts (sender and receiver)
  - Low balance alerts
  - Wallet transaction statements
  - Failed transaction alerts
  - Crypto deposit confirmations (blockchain confirmations)
  - Withdrawal approval required
  - Large transaction alerts (above threshold)

#### 13.2 In-App Notifications
- Payment status updates
- Upcoming renewals
- Action required alerts

### 14. Success Metrics

- Payment success rate > 95%
- Customer retention rate
- Average revenue per user (ARPU)
- Time to first payment
- Gateway uptime
- API adoption rate
- Customer satisfaction score

### 15. Environment Management Features

#### 15.1 Environment Switching
- Users can switch between environments in the UI
- Dashboard shows current active environment (dev/staging/prod)
- Environment-specific color coding (dev=blue, staging=yellow, prod=red)
- Confirmation required when switching to production

#### 15.2 Data Promotion
- **Plan Promotion**: Copy plans from dev → staging → production
- **Configuration Promotion**: Promote tax rules, features, modules between environments
- **Validation**: Check for dependencies before promotion
- **Rollback**: Revert promoted changes if issues detected
- **Approval Workflow**: Require admin approval for production promotions

#### 15.3 Environment Comparison
- Compare plans between environments (features, pricing differences)
- Compare gateway configurations
- Compare tax and currency settings
- Generate diff reports

#### 15.4 Test Data Management
- Generate test subscriptions in dev/staging
- Seed realistic test data per environment
- Clear test data without affecting production
- Mock payment gateway responses in sandbox

### 16. Future Enhancements (Roadmap)

- Mobile applications (iOS, Android) with wallet management
- Advanced fraud detection for wallet transactions
- Subscription analytics AI insights
- Usage-based billing
- Marketplace for payment gateway plugins
- Advanced dunning management
- Customer segmentation tools
- A/B testing for pricing strategies
- **Advanced Wallet Features**:
  - DeFi integration (staking, yield farming)
  - NFT wallet support
  - Cross-chain cryptocurrency swaps
  - Lightning Network for Bitcoin
  - Layer 2 solutions (Polygon, Arbitrum)
  - Fiat-to-crypto instant conversion
  - Peer-to-peer marketplace with escrow
  - Recurring crypto payments
  - Wallet interest/savings accounts
  - Multi-chain wallet management
- Buy Now Pay Later (BNPL) integration
- Wallet-based lending and credit lines
- Cashback and rewards program via wallet credits
- Automated portfolio rebalancing
- Tax reporting for crypto transactions

### 17. Glossary

**MRR:** Monthly Recurring Revenue
**ARR:** Annual Recurring Revenue
**Proration:** Proportional adjustment of charges when plan changes mid-cycle
**Dunning:** The process of communicating with customers to collect outstanding payments
**Gateway:** Payment service provider that processes transactions
**Webhook:** HTTP callback for real-time event notifications
**Tokenization:** Replacing sensitive payment data with unique identifiers
**Churn:** The rate at which customers cancel subscriptions
**Keycloak:** Open-source identity and access management solution for SSO and authentication
**JWT:** JSON Web Token - Standard format for securely transmitting authentication information
**SSO:** Single Sign-On - Authenticate once, access multiple applications
**MFA/2FA:** Multi-Factor/Two-Factor Authentication - Additional security layer beyond passwords
**OIDC:** OpenID Connect - Authentication protocol built on OAuth 2.0
**SAML:** Security Assertion Markup Language - Enterprise SSO standard
**RLS:** Row-Level Security - Database-level access control per row
**User Type:** Application-specific user classification within a tenant
**Environment:** Isolated instance (dev/staging/prod) with separate data and configurations
**Lookup:** Reference data entity stored in centralized lookup tables
**ISO 4217:** International standard for currency codes
**ISO 3166-1:** International standard for country codes
**Wallet:** Digital account that holds customer balance in specific currency
**Fiat Currency:** Traditional government-issued currency (USD, EUR, etc.)
**Cryptocurrency:** Digital currency secured by cryptography (BTC, ETH, etc.)
**Stablecoin:** Cryptocurrency pegged to stable asset like USD (USDT, USDC)
**Hot Wallet:** Online cryptocurrency wallet for immediate transactions
**Cold Wallet:** Offline cryptocurrency storage for enhanced security
**Blockchain:** Distributed ledger technology for cryptocurrency transactions
**Wallet Address:** Unique identifier for sending/receiving crypto payments
**Reserved Balance:** Wallet funds held for pending transactions
**Available Balance:** Wallet funds immediately available for use
**AML:** Anti-Money Laundering - compliance measures for financial transactions
**KYC:** Know Your Customer - identity verification process
**Multi-signature:** Security feature requiring multiple approvals for transactions
**Gas Fee:** Transaction fee paid on blockchain networks (Ethereum)
**Confirmation:** Number of blockchain blocks verifying a transaction
**Escrow:** Third-party holding of funds until conditions are met

---

**Document Version:** 2.0  
**Last Updated:** January 8, 2026  
**Document Owner:** Product Management Team

**Major Changes in v2.0:**
- Integrated Keycloak for authentication and authorization
- Added multi-environment support with environment-scoped data
- Consolidated countries and currencies into lookup system
- Enhanced security with JWT-based authentication
- Added environment promotion and comparison features
- **Added comprehensive multi-wallet system supporting fiat and cryptocurrency**
- **Added wallet transaction management (deposits, withdrawals, transfers, payments)**
- **Added support for Bitcoin, Ethereum, and stablecoins**
- **Enhanced with wallet analytics and reporting**

**Major Changes in v2.0:**
- Integrated Keycloak for authentication and authorization
- Added multi-environment support with environment-scoped data
- Consolidated countries and currencies into lookup system
- Enhanced security with JWT-based authentication
- Added environment promotion and comparison features