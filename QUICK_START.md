# Quick Start Guide

## 🚀 Getting Started

This guide will help you get the Payment SaaS platform up and running in minutes.

## Prerequisites

- Node.js 20+ and Yarn
- Docker and Docker Compose
- Keycloak instance (optional for testing)

## Setup Steps

### 1. Install Dependencies (Already Done! ✅)

```bash
yarn install
```

### 2. Configure Environment

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your settings
# Most defaults work for local development
```

### 3. Start Infrastructure

```bash
# Start all infrastructure services
yarn docker:up

# This starts:
# - PostgreSQL (localhost:5432)
# - Redis (localhost:6379)
# - MinIO (localhost:9000)
# - Prometheus (localhost:9090)
# - Grafana (localhost:3001)
# - Adminer (localhost:8080)
# - MailHog (localhost:8025)
```

### 4. Setup Database

```bash
# Generate migrations from schemas
yarn db:generate

# Run migrations
yarn db:migrate

# Seed initial data
yarn seed:data
```

### 5. Start Services (Implemented: Tenant & Customer)

```bash
# Terminal 1: Tenant Service
yarn start:tenant-service

# Terminal 2: Customer Service
yarn start:customer-service
```

## 🎯 What's Working Right Now

### ✅ Fully Functional

1. **Infrastructure**: All Docker services running
2. **Database**: PostgreSQL with complete schema (26+ tables)
3. **Tenant Service** (gRPC Port 5001):
   - Create/Read/Update/Delete tenants
   - User management with Keycloak mapping
   - Environment management
   - Full audit trail

4. **Customer Service** (gRPC Port 5006):
   - Create/Read/Update/Delete customers
   - Customer search
   - Multi-tenant isolation
   - Tax and country support

5. **Seed Data**:
   - All lookup types and values
   - Currencies (USD, EUR, GBP, EGP, BTC, ETH, USDT, USDC)
   - Countries (US, GB, EG, AE, SA, DE, FR)
   - Payment gateway types
   - All status codes
   - Test tenant and plans

## 📝 Testing the Services

### Using gRPC Client (grpcurl)

```bash
# Install grpcurl
brew install grpcurl  # macOS
# or download from: https://github.com/fullstorydev/grpcurl

# List services
grpcurl -plaintext localhost:5001 list

# Call Tenant Service
grpcurl -plaintext \
  -d '{"name": "My Company", "subdomain": "mycompany", "email": "admin@mycompany.com", "admin_keycloak_user_id": "user-123", "created_by": "system"}' \
  localhost:5001 tenant.TenantService/CreateTenant

# Call Customer Service
grpcurl -plaintext \
  -d '{"tenant_id": 1, "email": "john@example.com", "first_name": "John", "last_name": "Doe", "created_by": "user-123"}' \
  localhost:5006 customer.CustomerService/CreateCustomer
```

### Database Access

```bash
# Drizzle Studio (Recommended)
yarn db:studio
# Opens at https://local.drizzle.studio

# Or use Adminer
# Navigate to: http://localhost:8080
# Server: postgres
# Username: postgres
# Password: postgres
# Database: payment_saas
```

## 🔨 Next Implementation Steps

The foundation is complete! Here's what to implement next:

### Priority 1: Core Business Services
1. **Subscription Service** (Port 5002)
   - Follow the same pattern as Tenant/Customer services
   - Implement plan management, subscriptions, lifecycle

2. **Payment Service** (Port 5003)
   - Payment gateway integrations
   - Transaction processing
   - Webhook handling

3. **Wallet Service** (Port 5004)
   - Multi-wallet management
   - Balance tracking and transactions

### Priority 2: Supporting Services
4. **Invoice Service** (Port 5005)
   - PDF generation with Puppeteer
   - S3/MinIO storage
   - Template management

5. **Notification Service** (Port 5007)
   - Email notifications
   - Webhook delivery
   - BullMQ queue processing

### Priority 3: API Layer
6. **API Gateway** (Port 3000)
   - REST API with Swagger
   - GraphQL with Apollo Federation
   - Keycloak JWT authentication
   - Request routing to microservices

## 📚 Key Files and Locations

### Service Implementation Template

Each service follows this pattern:

```
apps/{service-name}/
├── src/
│   ├── main.ts              # gRPC server bootstrap
│   ├── {service}.module.ts  # NestJS module
│   ├── {service}.controller.ts  # gRPC handlers
│   └── {service}.service.ts     # Business logic
└── tsconfig.app.json
```

### Shared Libraries

```
libs/
├── common/        # Decorators, guards, filters, pipes
├── database/      # Drizzle ORM schemas (all 26+ tables)
├── proto/         # gRPC definitions (7 services)
└── config/        # Configuration service
```

### Scripts

```
scripts/
├── seed-data.ts        # Database seeding
├── keycloak-setup.ts   # Keycloak automation
└── generate-proto.sh   # Proto generation
```

## 🔍 Monitoring & Debugging

### Grafana Dashboards
- URL: http://localhost:3001
- Login: admin / admin
- Pre-configured Prometheus datasource

### Prometheus Metrics
- URL: http://localhost:9090
- Scraping all service metrics

### Redis Monitoring
- RedisInsight: http://localhost:8001
- View queues, keys, performance

### Email Testing
- MailHog UI: http://localhost:8025
- SMTP Port: 1025 (for services)

## 🐛 Troubleshooting

### Services won't start
```bash
# Check if infrastructure is running
docker ps

# Restart infrastructure
yarn docker:down
yarn docker:up
```

### Database connection errors
```bash
# Check PostgreSQL is ready
docker logs payment-saas-postgres

# Verify connection
psql -h localhost -U postgres -d payment_saas
```

### Port conflicts
- Check if ports 5001, 5006 are available
- Modify service ports in .env if needed

## 📖 Documentation

- [README.md](./README.md) - Full project documentation
- [PRD](./payment_saas_prd.md) - Product requirements
- [ERD](./payment_saas_erd.md) - Database schema
- [Implementation Status](./IMPLEMENTATION_STATUS.md) - Detailed progress

## 🎓 Learning Resources

### NestJS Microservices
- https://docs.nestjs.com/microservices/basics
- https://docs.nestjs.com/microservices/grpc

### Drizzle ORM
- https://orm.drizzle.team/docs/overview
- https://orm.drizzle.team/docs/rqb

### gRPC
- https://grpc.io/docs/languages/node/

## 🤝 Contributing

The project structure makes it easy to add new services:

1. Copy an existing service (tenant-service or customer-service)
2. Update the proto file reference
3. Implement your business logic
4. Add to nest-cli.json
5. Test with grpcurl

## 🚀 Production Deployment

For production deployment:

1. Update all .env variables for production
2. Enable TLS for gRPC and HTTP
3. Setup Kubernetes manifests (future)
4. Configure proper secrets management
5. Enable monitoring alerts in Grafana

---

**Happy Coding! 🎉**

For questions or issues, check the documentation or implementation status file.
