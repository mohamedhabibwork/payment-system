// gRPC service interface exports
// These will be generated from proto files using ts-proto or @grpc/proto-loader

export interface GrpcServiceOptions {
  package: string;
  protoPath: string;
  url: string;
}

export const GRPC_SERVICES_CONFIG = {
  TENANT_SERVICE: {
    package: 'tenant',
    protoPath: 'libs/proto/src/tenant.proto',
    url: process.env.TENANT_SERVICE_GRPC_URL || 'localhost:5001',
  },
  SUBSCRIPTION_SERVICE: {
    package: 'subscription',
    protoPath: 'libs/proto/src/subscription.proto',
    url: process.env.SUBSCRIPTION_SERVICE_GRPC_URL || 'localhost:5002',
  },
  PAYMENT_SERVICE: {
    package: 'payment',
    protoPath: 'libs/proto/src/payment.proto',
    url: process.env.PAYMENT_SERVICE_GRPC_URL || 'localhost:5003',
  },
  WALLET_SERVICE: {
    package: 'wallet',
    protoPath: 'libs/proto/src/wallet.proto',
    url: process.env.WALLET_SERVICE_GRPC_URL || 'localhost:5004',
  },
  INVOICE_SERVICE: {
    package: 'invoice',
    protoPath: 'libs/proto/src/invoice.proto',
    url: process.env.INVOICE_SERVICE_GRPC_URL || 'localhost:5005',
  },
  CUSTOMER_SERVICE: {
    package: 'customer',
    protoPath: 'libs/proto/src/customer.proto',
    url: process.env.CUSTOMER_SERVICE_GRPC_URL || 'localhost:5006',
  },
  NOTIFICATION_SERVICE: {
    package: 'notification',
    protoPath: 'libs/proto/src/notification.proto',
    url: process.env.NOTIFICATION_SERVICE_GRPC_URL || 'localhost:5007',
  },
};
