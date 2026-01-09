import { Injectable } from '@nestjs/common';
import { Registry, Counter, Histogram, Gauge, collectDefaultMetrics } from 'prom-client';

@Injectable()
export class MetricsService {
  private readonly registry: Registry;

  // HTTP Metrics
  public readonly httpRequestsTotal: Counter;
  public readonly httpRequestDuration: Histogram;
  public readonly httpRequestErrors: Counter;

  // gRPC Metrics
  public readonly grpcRequestsTotal: Counter;
  public readonly grpcRequestDuration: Histogram;
  public readonly grpcRequestErrors: Counter;

  // Database Metrics
  public readonly dbQueriesTotal: Counter;
  public readonly dbQueryDuration: Histogram;
  public readonly dbConnectionPoolSize: Gauge;
  public readonly dbQueryErrors: Counter;

  // Queue Metrics
  public readonly queueJobsTotal: Counter;
  public readonly queueJobDuration: Histogram;
  public readonly queueDepth: Gauge;
  public readonly queueFailedJobs: Counter;

  // Business Metrics
  public readonly paymentsTotal: Counter;
  public readonly paymentsAmount: Counter;
  public readonly subscriptionsCreated: Counter;
  public readonly invoicesGenerated: Counter;
  public readonly walletTransactionsTotal: Counter;

  constructor() {
    this.registry = new Registry();

    // Collect default metrics (CPU, memory, etc.)
    collectDefaultMetrics({ register: this.registry });

    // HTTP Metrics
    this.httpRequestsTotal = new Counter({
      name: 'http_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'path', 'status'],
      registers: [this.registry],
    });

    this.httpRequestDuration = new Histogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['method', 'path', 'status'],
      buckets: [0.1, 0.5, 1, 2, 5, 10],
      registers: [this.registry],
    });

    this.httpRequestErrors = new Counter({
      name: 'http_request_errors_total',
      help: 'Total number of HTTP request errors',
      labelNames: ['method', 'path', 'status'],
      registers: [this.registry],
    });

    // gRPC Metrics
    this.grpcRequestsTotal = new Counter({
      name: 'grpc_requests_total',
      help: 'Total number of gRPC requests',
      labelNames: ['service', 'method', 'status'],
      registers: [this.registry],
    });

    this.grpcRequestDuration = new Histogram({
      name: 'grpc_request_duration_seconds',
      help: 'gRPC request duration in seconds',
      labelNames: ['service', 'method', 'status'],
      buckets: [0.01, 0.05, 0.1, 0.5, 1, 2],
      registers: [this.registry],
    });

    this.grpcRequestErrors = new Counter({
      name: 'grpc_request_errors_total',
      help: 'Total number of gRPC request errors',
      labelNames: ['service', 'method'],
      registers: [this.registry],
    });

    // Database Metrics
    this.dbQueriesTotal = new Counter({
      name: 'db_queries_total',
      help: 'Total number of database queries',
      labelNames: ['operation', 'table'],
      registers: [this.registry],
    });

    this.dbQueryDuration = new Histogram({
      name: 'db_query_duration_seconds',
      help: 'Database query duration in seconds',
      labelNames: ['operation', 'table'],
      buckets: [0.01, 0.05, 0.1, 0.5, 1],
      registers: [this.registry],
    });

    this.dbConnectionPoolSize = new Gauge({
      name: 'db_connection_pool_size',
      help: 'Current database connection pool size',
      registers: [this.registry],
    });

    this.dbQueryErrors = new Counter({
      name: 'db_query_errors_total',
      help: 'Total number of database query errors',
      labelNames: ['operation', 'table'],
      registers: [this.registry],
    });

    // Queue Metrics
    this.queueJobsTotal = new Counter({
      name: 'queue_jobs_total',
      help: 'Total number of queue jobs',
      labelNames: ['queue', 'status'],
      registers: [this.registry],
    });

    this.queueJobDuration = new Histogram({
      name: 'queue_job_duration_seconds',
      help: 'Queue job processing duration in seconds',
      labelNames: ['queue'],
      buckets: [0.5, 1, 2, 5, 10, 30, 60],
      registers: [this.registry],
    });

    this.queueDepth = new Gauge({
      name: 'queue_depth',
      help: 'Current queue depth (waiting jobs)',
      labelNames: ['queue'],
      registers: [this.registry],
    });

    this.queueFailedJobs = new Counter({
      name: 'queue_failed_jobs_total',
      help: 'Total number of failed queue jobs',
      labelNames: ['queue', 'reason'],
      registers: [this.registry],
    });

    // Business Metrics
    this.paymentsTotal = new Counter({
      name: 'payments_total',
      help: 'Total number of payments',
      labelNames: ['gateway', 'status', 'currency'],
      registers: [this.registry],
    });

    this.paymentsAmount = new Counter({
      name: 'payments_amount_total',
      help: 'Total payment amounts',
      labelNames: ['gateway', 'currency'],
      registers: [this.registry],
    });

    this.subscriptionsCreated = new Counter({
      name: 'subscriptions_created_total',
      help: 'Total number of subscriptions created',
      labelNames: ['plan', 'billing_period'],
      registers: [this.registry],
    });

    this.invoicesGenerated = new Counter({
      name: 'invoices_generated_total',
      help: 'Total number of invoices generated',
      labelNames: ['status'],
      registers: [this.registry],
    });

    this.walletTransactionsTotal = new Counter({
      name: 'wallet_transactions_total',
      help: 'Total number of wallet transactions',
      labelNames: ['type', 'currency'],
      registers: [this.registry],
    });
  }

  getRegistry(): Registry {
    return this.registry;
  }

  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }

  // Helper methods for common operations
  recordHttpRequest(method: string, path: string, status: number, duration: number) {
    this.httpRequestsTotal.inc({ method, path, status: status.toString() });
    this.httpRequestDuration.observe({ method, path, status: status.toString() }, duration);
    
    if (status >= 400) {
      this.httpRequestErrors.inc({ method, path, status: status.toString() });
    }
  }

  recordGrpcRequest(service: string, method: string, status: string, duration: number) {
    this.grpcRequestsTotal.inc({ service, method, status });
    this.grpcRequestDuration.observe({ service, method, status }, duration);
    
    if (status !== 'OK') {
      this.grpcRequestErrors.inc({ service, method });
    }
  }

  recordDbQuery(operation: string, table: string, duration: number, error?: boolean) {
    this.dbQueriesTotal.inc({ operation, table });
    this.dbQueryDuration.observe({ operation, table }, duration);
    
    if (error) {
      this.dbQueryErrors.inc({ operation, table });
    }
  }

  recordQueueJob(queue: string, status: string, duration?: number) {
    this.queueJobsTotal.inc({ queue, status });
    
    if (duration !== undefined) {
      this.queueJobDuration.observe({ queue }, duration);
    }
    
    if (status === 'failed') {
      this.queueFailedJobs.inc({ queue, reason: 'unknown' });
    }
  }

  updateQueueDepth(queue: string, depth: number) {
    this.queueDepth.set({ queue }, depth);
  }

  recordPayment(gateway: string, status: string, currency: string, amount?: number) {
    this.paymentsTotal.inc({ gateway, status, currency });
    
    if (amount !== undefined) {
      this.paymentsAmount.inc({ gateway, currency }, amount);
    }
  }

  recordSubscription(plan: string, billingPeriod: string) {
    this.subscriptionsCreated.inc({ plan, billing_period: billingPeriod });
  }

  recordInvoice(status: string) {
    this.invoicesGenerated.inc({ status });
  }

  recordWalletTransaction(type: string, currency: string) {
    this.walletTransactionsTotal.inc({ type, currency });
  }
}
