# Payment SaaS Platform - Microservices Architecture

A comprehensive multi-tenant payment SaaS platform built with NestJS microservices, supporting multiple payment gateways, subscriptions, multi-wallet system, and invoice generation.

## Architecture

This system uses a microservices architecture with the following services communicating via gRPC:

- **API Gateway**: Unified REST + GraphQL API with Keycloak authentication
- **Tenant Service**: Tenant and user management
- **Customer Service**: Customer CRUD operations
- **Subscription Service**: Plans, features, modules, and subscriptions
- **Payment Service**: Payment gateway integrations (Stripe, PayPal, Paymob, Fawry)
- **Wallet Service**: Multi-wallet management (fiat + crypto)
- **Invoice Service**: Invoice generation with PDF storage (S3/MinIO)
- **Notification Service**: Email and webhook notifications

## Tech Stack

- **Framework**: NestJS 11 (TypeScript)
- **Database**: PostgreSQL 16 with Drizzle ORM
- **Cache/Queue**: Redis 7 + BullMQ
- **Authentication**: Keycloak (External)
- **Communication**: gRPC
- **APIs**: REST + GraphQL (Apollo Federation)
- **Storage**: MinIO/S3 for invoice PDFs
- **Monitoring**: Prometheus + Grafana
- **Payment Gateways**: Stripe, PayPal, Paymob, Fawry

## Prerequisites

- Node.js 20+
- Docker & Docker Compose
- Yarn
- Keycloak instance (external)

## Project Structure

```
payment-system/
├── apps/                          # Microservices
│   ├── api-gateway/              # REST + GraphQL API Gateway
│   ├── tenant-service/           # Tenant microservice
│   ├── subscription-service/     # Subscription microservice
│   ├── payment-service/          # Payment microservice
│   ├── wallet-service/           # Wallet microservice
│   ├── invoice-service/          # Invoice microservice
│   ├── customer-service/         # Customer microservice
│   └── notification-service/     # Notification microservice
├── libs/                          # Shared libraries
│   ├── common/                   # Shared utilities, decorators, guards
│   ├── database/                 # Drizzle ORM schemas and migrations
│   ├── proto/                    # gRPC proto files
│   └── config/                   # Configuration module
├── scripts/                       # Utility scripts
│   ├── seed-data.ts              # Database seeding
│   ├── keycloak-setup.ts         # Keycloak setup automation
│   └── generate-proto.sh         # Proto generation
├── docker/                        # Docker infrastructure
│   ├── docker-compose.yml        # Infrastructure services
│   ├── prometheus.yml            # Prometheus config
│   └── grafana/                  # Grafana dashboards
└── test/                          # E2E tests
```

## Quick Start

### 1. Install Dependencies

```bash
yarn install
```

### 2. Setup Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Edit `.env` with your configuration (database, Redis, Keycloak, etc.)

### 3. Start Infrastructure Services

```bash
yarn docker:up
```

This starts:
- PostgreSQL (port 5432)
- Redis (port 6379)
- MinIO (port 9000, console 9001)
- Prometheus (port 9090)
- Grafana (port 3001)
- RedisInsight (port 8001)
- Adminer (port 8080)
- MailHog (SMTP 1025, UI 8025)

### 4. Generate Database Migrations

```bash
yarn db:generate
```

### 5. Run Database Migrations

```bash
yarn db:migrate
```

### 6. Seed Database

```bash
yarn seed:data
```

This seeds:
- Lookup types and lookups (currencies, countries, statuses)
- Environments (development, staging, production, sandbox, UAT)
- Test tenant and plans

### 7. Setup Keycloak (Optional)

If you have Keycloak running:

```bash
yarn seed:keycloak
```

This creates:
- Realm: `payment-saas`
- Client: `payment-saas-api`
- Roles: tenant-admin, tenant-manager, tenant-viewer, etc.
- Test users with passwords

Test users:
- admin@habib.cloud / Admin123!
- manager@habib.cloud / Manager123!
- viewer@habib.cloud / Viewer123!
- billing@habib.cloud / Billing123!

### 8. Start Services

Start all services in separate terminals:

```bash
# API Gateway
yarn start:api-gateway

# Microservices
yarn start:tenant-service
yarn start:subscription-service
yarn start:payment-service
yarn start:wallet-service
yarn start:invoice-service
yarn start:customer-service
yarn start:notification-service
```

Or start a specific service in watch mode:

```bash
yarn start:dev api-gateway
```

## API Documentation

### REST API

Swagger documentation available at: `http://localhost:3000/api/docs`

### GraphQL API

GraphQL Playground available at: `http://localhost:3000/graphql`

## Database Management

### Drizzle Studio

View and manage database with Drizzle Studio:

```bash
yarn db:studio
```

Opens at: `https://local.drizzle.studio`

### Adminer

Web-based database management available at: `http://localhost:8080`

## Monitoring

- **Grafana**: `http://localhost:3001` (admin/admin)
- **Prometheus**: `http://localhost:9090`
- **RedisInsight**: `http://localhost:8001`

## Development Tools

- **MinIO Console**: `http://localhost:9001` (minioadmin/minioadmin)
- **MailHog**: `http://localhost:8025` (Email testing)

## Service Ports

- API Gateway: 3000 (HTTP), 5000 (gRPC)
- Tenant Service: 5001 (gRPC)
- Subscription Service: 5002 (gRPC)
- Payment Service: 5003 (gRPC)
- Wallet Service: 5004 (gRPC)
- Invoice Service: 5005 (gRPC)
- Customer Service: 5006 (gRPC)
- Notification Service: 5007 (gRPC)

## Testing

```bash
# Unit tests
yarn test

# E2E tests
yarn test:e2e

# Test coverage
yarn test:cov
```

## Key Features

### Multi-Tenancy
- Complete tenant isolation
- User type-based permissions
- Environment-scoped data (dev/staging/prod)

### Subscription Management
- Flexible plans with features and modules
- Multiple billing periods
- Trial periods
- Upgrades/downgrades with proration

### Payment Processing
- Multiple payment gateways
- Tokenized payment methods
- Transaction retry logic
- Webhook handling

### Multi-Wallet System
- Fiat and cryptocurrency support
- Balance tracking (total, reserved, available)
- Deposits, withdrawals, transfers
- Wallet-to-wallet payments

### Invoice Generation
- Customizable HTML/CSS templates
- PDF generation with Puppeteer
- S3/MinIO storage
- Automatic invoice numbering

### Security
- Keycloak JWT authentication
- Row-level security (RLS)
- Multi-tenant data isolation
- Environment isolation
- Audit logging

## Documentation

- [Product Requirements Document](./payment_saas_prd.md)
- [Entity Relationship Diagram](./payment_saas_erd.md)
- [Implementation Plan](./.cursor/plans/payment_saas_microservices_4f9c52e3.plan.md)

## Support

For issues and questions, please check the documentation or contact the development team.

## License

UNLICENSED - Private use only
