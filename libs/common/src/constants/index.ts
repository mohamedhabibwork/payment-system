export const USER_TYPES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  VIEWER: 'viewer',
  SUPPORT: 'support',
  BILLING: 'billing',
  DEVELOPER: 'developer',
} as const;

export const ENVIRONMENTS = {
  DEVELOPMENT: 'development',
  STAGING: 'staging',
  PRODUCTION: 'production',
  SANDBOX: 'sandbox',
  UAT: 'uat',
} as const;

export const GRPC_SERVICES = {
  TENANT_SERVICE: 'TENANT_SERVICE',
  SUBSCRIPTION_SERVICE: 'SUBSCRIPTION_SERVICE',
  PAYMENT_SERVICE: 'PAYMENT_SERVICE',
  WALLET_SERVICE: 'WALLET_SERVICE',
  INVOICE_SERVICE: 'INVOICE_SERVICE',
  CUSTOMER_SERVICE: 'CUSTOMER_SERVICE',
  NOTIFICATION_SERVICE: 'NOTIFICATION_SERVICE',
} as const;

// QUEUE_NAMES is exported from './queues/queue-config' to avoid duplication
