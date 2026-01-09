import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { SubscriptionService } from './subscription.service';

@Controller()
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  @GrpcMethod('SubscriptionService', 'CreatePlan')
  async createPlan(data: any) {
    return this.subscriptionService.createPlan(data);
  }

  @GrpcMethod('SubscriptionService', 'GetPlan')
  async getPlan(data: any) {
    return this.subscriptionService.getPlan(data);
  }

  @GrpcMethod('SubscriptionService', 'ListPlans')
  async listPlans(data: any) {
    return this.subscriptionService.listPlans(data);
  }

  @GrpcMethod('SubscriptionService', 'UpdatePlan')
  async updatePlan(data: any) {
    return this.subscriptionService.updatePlan(data);
  }

  @GrpcMethod('SubscriptionService', 'CreateSubscription')
  async createSubscription(data: any) {
    return this.subscriptionService.createSubscription(data);
  }

  @GrpcMethod('SubscriptionService', 'GetSubscription')
  async getSubscription(data: any) {
    return this.subscriptionService.getSubscription(data);
  }

  @GrpcMethod('SubscriptionService', 'ListSubscriptions')
  async listSubscriptions(data: any) {
    return this.subscriptionService.listSubscriptions(data);
  }

  @GrpcMethod('SubscriptionService', 'UpgradeSubscription')
  async upgradeSubscription(data: any) {
    return this.subscriptionService.upgradeSubscription(data);
  }

  @GrpcMethod('SubscriptionService', 'CancelSubscription')
  async cancelSubscription(data: any) {
    return this.subscriptionService.cancelSubscription(data);
  }

  @GrpcMethod('SubscriptionService', 'RenewSubscription')
  async renewSubscription(data: any) {
    return this.subscriptionService.renewSubscription(data);
  }
}
