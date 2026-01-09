import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import { AppConfigModule } from '@app/config';
import { MetricsModule } from '@app/common';

// Auth
import { KeycloakStrategy } from './auth/keycloak.strategy';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { TenantContextInterceptor } from './auth/tenant-context.interceptor';

// gRPC Clients
import { TenantGrpcClient } from './grpc/tenant.client';
import { CustomerGrpcClient } from './grpc/customer.client';
import { SubscriptionGrpcClient } from './grpc/subscription.client';
import { PaymentGrpcClient } from './grpc/payment.client';
import { WalletGrpcClient } from './grpc/wallet.client';
import { InvoiceGrpcClient } from './grpc/invoice.client';
import { NotificationGrpcClient } from './grpc/notification.client';

// REST Controllers
import { TenantsController } from './rest/tenants.controller';
import { CustomersController } from './rest/customers.controller';
import { SubscriptionsController } from './rest/subscriptions.controller';
import { PaymentsController } from './rest/payments.controller';
import { WalletsController } from './rest/wallets.controller';
import { InvoicesController } from './rest/invoices.controller';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'keycloak' }),
    AppConfigModule,
    MetricsModule,
  ],
  controllers: [
    TenantsController,
    CustomersController,
    SubscriptionsController,
    PaymentsController,
    WalletsController,
    InvoicesController,
  ],
  providers: [
    // Auth
    KeycloakStrategy,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TenantContextInterceptor,
    },
    // gRPC Clients
    TenantGrpcClient,
    CustomerGrpcClient,
    SubscriptionGrpcClient,
    PaymentGrpcClient,
    WalletGrpcClient,
    InvoiceGrpcClient,
    NotificationGrpcClient,
  ],
})
export class ApiGatewayModule {}
