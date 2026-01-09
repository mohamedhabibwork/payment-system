import { QueueOptions, WorkerOptions } from 'bullmq';

export const QUEUE_NAMES = {
  SUBSCRIPTION_RENEWAL: 'subscription-renewal',
  TRIAL_EXPIRATION: 'trial-expiration',
  PAYMENT_PROCESSING: 'payment-processing',
  PAYMENT_RETRY: 'payment-retry',
  INVOICE_GENERATION: 'invoice-generation',
  INVOICE_DELIVERY: 'invoice-delivery',
  EMAIL_NOTIFICATIONS: 'email-notifications',
  WEBHOOK_DELIVERY: 'webhook-delivery',
} as const;

export function getRedisConnection() {
  return {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
  };
}

export const defaultQueueOptions: QueueOptions = {
  connection: getRedisConnection(),
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: 100,
    removeOnFail: 200,
  },
};

export const defaultWorkerOptions: Omit<WorkerOptions, 'connection'> = {
  concurrency: 5,
  limiter: {
    max: 10,
    duration: 1000,
  },
};

export interface QueueJob<T = any> {
  id?: string;
  data: T;
  opts?: {
    delay?: number;
    priority?: number;
    attempts?: number;
  };
}

// Subscription renewal job
export interface SubscriptionRenewalJob {
  subscriptionId: number;
  tenantId: number;
  customerId: number;
  amount: string;
}

// Trial expiration job
export interface TrialExpirationJob {
  subscriptionId: number;
  tenantId: number;
  customerId: number;
  customerEmail: string;
  planName: string;
  expirationDate: string;
}

// Payment processing job
export interface PaymentProcessingJob {
  tenantId: number;
  customerId: number;
  amount: string;
  currencyId: number;
  gatewayCode: string;
  paymentMethodId?: string;
  description?: string;
}

// Payment retry job
export interface PaymentRetryJob {
  transactionId: number;
  tenantId: number;
  attemptNumber: number;
}

// Invoice generation job
export interface InvoiceGenerationJob {
  tenantId: number;
  customerId: number;
  subscriptionId?: number;
  lineItems: Array<{
    description: string;
    quantity: string;
    unit_price: string;
    tax_amount?: string;
  }>;
}

// Invoice delivery job
export interface InvoiceDeliveryJob {
  invoiceId: number;
  tenantId: number;
  customerEmail: string;
  invoiceNumber: string;
  pdfUrl: string;
}

// Email notification job
export interface EmailNotificationJob {
  to: string;
  subject: string;
  templateName: string;
  templateData: Record<string, any>;
}

// Webhook delivery job
export interface WebhookDeliveryJob {
  tenantId: number;
  endpoint: string;
  eventType: string;
  payload: Record<string, any>;
  secretKey?: string;
  attemptNumber?: number;
}
