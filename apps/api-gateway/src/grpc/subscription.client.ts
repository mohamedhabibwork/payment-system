import { Injectable, OnModuleInit } from '@nestjs/common';
import { ClientGrpc, Client, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { firstValueFrom } from 'rxjs';

interface SubscriptionService {
  createPlan(data: any): Promise<any>;
  getPlan(data: any): Promise<any>;
  listPlans(data: any): Promise<any>;
  createSubscription(data: any): Promise<any>;
  getSubscription(data: any): Promise<any>;
  listSubscriptions(data: any): Promise<any>;
  upgradeSubscription(data: any): Promise<any>;
  cancelSubscription(data: any): Promise<any>;
}

@Injectable()
export class SubscriptionGrpcClient implements OnModuleInit {
  @Client({
    transport: Transport.GRPC,
    options: {
      package: 'subscription',
      protoPath: join(__dirname, '../../../libs/proto/src/subscription.proto'),
      url: process.env.SUBSCRIPTION_SERVICE_GRPC_URL || 'localhost:5002',
    },
  })
  private client: ClientGrpc;

  private subscriptionService: SubscriptionService;

  onModuleInit() {
    this.subscriptionService = this.client.getService<SubscriptionService>('SubscriptionService');
  }

  async createPlan(data: any): Promise<any> {
    return firstValueFrom(this.subscriptionService.createPlan(data) as any);
  }

  async getPlan(data: any): Promise<any> {
    return firstValueFrom(this.subscriptionService.getPlan(data) as any);
  }

  async listPlans(data: any): Promise<any> {
    return firstValueFrom(this.subscriptionService.listPlans(data) as any);
  }

  async createSubscription(data: any): Promise<any> {
    return firstValueFrom(this.subscriptionService.createSubscription(data) as any);
  }

  async getSubscription(data: any): Promise<any> {
    return firstValueFrom(this.subscriptionService.getSubscription(data) as any);
  }

  async listSubscriptions(data: any): Promise<any> {
    return firstValueFrom(this.subscriptionService.listSubscriptions(data) as any);
  }

  async upgradeSubscription(data: any): Promise<any> {
    return firstValueFrom(this.subscriptionService.upgradeSubscription(data) as any);
  }

  async cancelSubscription(data: any): Promise<any> {
    return firstValueFrom(this.subscriptionService.cancelSubscription(data) as any);
  }
}
