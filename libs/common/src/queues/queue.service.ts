import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import {
  QUEUE_NAMES,
  defaultQueueOptions,
  getRedisConnection,
  QueueJob,
} from './queue-config';

@Injectable()
export class QueueService implements OnModuleDestroy {
  private queues: Map<string, Queue>;

  constructor() {
    this.queues = new Map();
    this.initializeQueues();
  }

  private initializeQueues() {
    Object.values(QUEUE_NAMES).forEach((queueName) => {
      const queue = new Queue(queueName, defaultQueueOptions);
      this.queues.set(queueName, queue);
    });
  }

  async addJob<T = any>(queueName: string, job: QueueJob<T>) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    return await queue.add(job.id || 'job', job.data, job.opts);
  }

  // Subscription renewal
  async addSubscriptionRenewalJob(data: any, delay?: number) {
    return this.addJob(QUEUE_NAMES.SUBSCRIPTION_RENEWAL, {
      data,
      opts: { delay },
    });
  }

  // Trial expiration
  async addTrialExpirationJob(data: any, delay?: number) {
    return this.addJob(QUEUE_NAMES.TRIAL_EXPIRATION, {
      data,
      opts: { delay },
    });
  }

  // Payment processing
  async addPaymentProcessingJob(data: any, priority?: number) {
    return this.addJob(QUEUE_NAMES.PAYMENT_PROCESSING, {
      data,
      opts: { priority },
    });
  }

  // Payment retry
  async addPaymentRetryJob(data: any, delay?: number) {
    return this.addJob(QUEUE_NAMES.PAYMENT_RETRY, {
      data,
      opts: { delay, attempts: 3 },
    });
  }

  // Invoice generation
  async addInvoiceGenerationJob(data: any) {
    return this.addJob(QUEUE_NAMES.INVOICE_GENERATION, {
      data,
    });
  }

  // Invoice delivery
  async addInvoiceDeliveryJob(data: any) {
    return this.addJob(QUEUE_NAMES.INVOICE_DELIVERY, {
      data,
    });
  }

  // Email notifications
  async addEmailNotificationJob(data: any, priority?: number) {
    return this.addJob(QUEUE_NAMES.EMAIL_NOTIFICATIONS, {
      data,
      opts: { priority },
    });
  }

  // Webhook delivery
  async addWebhookDeliveryJob(data: any, delay?: number) {
    return this.addJob(QUEUE_NAMES.WEBHOOK_DELIVERY, {
      data,
      opts: { delay, attempts: 5 },
    });
  }

  // Queue management
  async getQueueMetrics(queueName: string) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    const [waiting, active, completed, failed, delayed] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount(),
    ]);

    return {
      queueName,
      waiting,
      active,
      completed,
      failed,
      delayed,
      total: waiting + active + delayed,
    };
  }

  async getAllQueuesMetrics() {
    const metrics = await Promise.all(
      Array.from(this.queues.keys()).map((queueName) =>
        this.getQueueMetrics(queueName)
      )
    );

    return metrics;
  }

  async pauseQueue(queueName: string) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    await queue.pause();
  }

  async resumeQueue(queueName: string) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    await queue.resume();
  }

  async obliterateQueue(queueName: string) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    await queue.obliterate({ force: true });
  }

  async onModuleDestroy() {
    await Promise.all(
      Array.from(this.queues.values()).map((queue) => queue.close())
    );
  }
}
