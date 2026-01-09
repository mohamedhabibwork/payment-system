import { Injectable } from '@nestjs/common';
import { eq, and, isNull } from 'drizzle-orm';
import { DatabaseService } from '@app/database';
import { plans, planPricing, subscriptions, subscriptionHistory } from '@app/database';

@Injectable()
export class SubscriptionService {
  constructor(private readonly db: DatabaseService) {}

  async createPlan(data: any) {
    const [plan] = await this.db.db.insert(plans).values({
      tenantId: data.tenant_id,
      environmentId: data.environment_id,
      name: data.name,
      slug: data.slug,
      description: data.description,
      trialDays: data.trial_days || 0,
      requirePaymentMethod: data.require_payment_method || false,
      metadata: data.metadata ? JSON.parse(data.metadata) : null,
      active: true,
      version: 1,
      createdBy: data.created_by,
    }).returning();

    return this.formatPlan(plan);
  }

  async getPlan(data: any) {
    const condition = data.id
      ? eq(plans.id, data.id)
      : data.uuid
      ? eq(plans.uuid, data.uuid)
      : eq(plans.slug, data.slug);

    const [plan] = await this.db.db
      .select()
      .from(plans)
      .where(
        and(
          condition,
          eq(plans.tenantId, data.tenant_id),
          eq(plans.environmentId, data.environment_id),
          isNull(plans.deletedAt)
        )
      )
      .limit(1);

    if (!plan) {
      throw new Error('Plan not found');
    }

    return this.formatPlan(plan);
  }

  async listPlans(data: any) {
    const page = data.page || 1;
    const limit = data.limit || 10;
    const offset = (page - 1) * limit;

    const conditions = [
      eq(plans.tenantId, data.tenant_id),
      eq(plans.environmentId, data.environment_id),
      isNull(plans.deletedAt),
    ];

    if (data.active_only) {
      conditions.push(eq(plans.active, true));
    }

    const planList = await this.db.db
      .select()
      .from(plans)
      .where(and(...conditions))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await this.db.db
      .select({ count: plans.id })
      .from(plans)
      .where(and(...conditions));

    return {
      plans: planList.map(p => this.formatPlan(p)),
      total: count || 0,
      page,
      limit,
    };
  }

  async updatePlan(data: any) {
    const updateData: any = {
      updatedBy: data.updated_by,
      updatedAt: new Date(),
    };

    if (data.name) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.active !== undefined) updateData.active = data.active;
    if (data.trial_days !== undefined) updateData.trialDays = data.trial_days;
    if (data.metadata) updateData.metadata = JSON.parse(data.metadata);

    const [plan] = await this.db.db
      .update(plans)
      .set(updateData)
      .where(
        and(
          eq(plans.id, data.id),
          eq(plans.tenantId, data.tenant_id),
          isNull(plans.deletedAt)
        )
      )
      .returning();

    if (!plan) {
      throw new Error('Plan not found');
    }

    return this.formatPlan(plan);
  }

  async createSubscription(data: any) {
    // Calculate trial end date if plan has trial days
    let trialEndsAt = null;
    if (data.trial_days && data.trial_days > 0) {
      const trialEnd = new Date();
      trialEnd.setDate(trialEnd.getDate() + data.trial_days);
      trialEndsAt = trialEnd.toISOString().split('T')[0];
    }

    // Calculate period dates
    const currentPeriodStart = new Date().toISOString().split('T')[0];
    const currentPeriodEnd = this.calculatePeriodEnd(currentPeriodStart, data.billing_period_id);

    const [subscription] = await this.db.db.insert(subscriptions).values({
      tenantId: data.tenant_id,
      environmentId: data.environment_id,
      customerId: data.customer_id,
      planId: data.plan_id,
      statusId: data.status_id || 1, // Default status
      billingPeriodId: data.billing_period_id,
      currencyId: data.currency_id,
      amount: data.amount,
      trialEndsAt,
      currentPeriodStart,
      currentPeriodEnd,
      autoRenew: true,
      metadata: null,
      createdBy: data.created_by,
    }).returning();

    return this.formatSubscription(subscription);
  }

  async getSubscription(data: any) {
    const condition = data.id
      ? eq(subscriptions.id, data.id)
      : eq(subscriptions.uuid, data.uuid);

    const [subscription] = await this.db.db
      .select()
      .from(subscriptions)
      .where(
        and(
          condition,
          eq(subscriptions.tenantId, data.tenant_id),
          isNull(subscriptions.deletedAt)
        )
      )
      .limit(1);

    if (!subscription) {
      throw new Error('Subscription not found');
    }

    return this.formatSubscription(subscription);
  }

  async listSubscriptions(data: any) {
    const page = data.page || 1;
    const limit = data.limit || 10;
    const offset = (page - 1) * limit;

    const conditions = [
      eq(subscriptions.tenantId, data.tenant_id),
      eq(subscriptions.environmentId, data.environment_id),
      isNull(subscriptions.deletedAt),
    ];

    if (data.customer_id) {
      conditions.push(eq(subscriptions.customerId, data.customer_id));
    }

    if (data.status_id) {
      conditions.push(eq(subscriptions.statusId, data.status_id));
    }

    const subscriptionList = await this.db.db
      .select()
      .from(subscriptions)
      .where(and(...conditions))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await this.db.db
      .select({ count: subscriptions.id })
      .from(subscriptions)
      .where(and(...conditions));

    return {
      subscriptions: subscriptionList.map(s => this.formatSubscription(s)),
      total: count || 0,
      page,
      limit,
    };
  }

  async upgradeSubscription(data: any) {
    const [subscription] = await this.db.db
      .select()
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.id, data.id),
          eq(subscriptions.tenantId, data.tenant_id),
          isNull(subscriptions.deletedAt)
        )
      )
      .limit(1);

    if (!subscription) {
      throw new Error('Subscription not found');
    }

    // Calculate proration if immediate upgrade
    let prorationAmount = '0';
    if (data.immediate) {
      // Simplified proration calculation
      prorationAmount = '0'; // TODO: Implement proration logic
    }

    // Update subscription
    const [updated] = await this.db.db
      .update(subscriptions)
      .set({
        planId: data.new_plan_id,
        updatedBy: data.updated_by,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, data.id))
      .returning();

    // Record history
    await this.db.db.insert(subscriptionHistory).values({
      subscriptionId: data.id,
      fromPlanId: subscription.planId,
      toPlanId: data.new_plan_id,
      action: 'upgrade',
      prorationAmount,
      notes: data.immediate ? 'Immediate upgrade' : 'End of period upgrade',
      occurredAt: new Date(),
      createdBy: data.updated_by,
    });

    return this.formatSubscription(updated);
  }

  async cancelSubscription(data: any) {
    const cancelDate = data.immediate ? new Date().toISOString().split('T')[0] : null;

    const [subscription] = await this.db.db
      .update(subscriptions)
      .set({
        cancelledAt: cancelDate,
        autoRenew: false,
        updatedBy: data.updated_by,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(subscriptions.id, data.id),
          eq(subscriptions.tenantId, data.tenant_id),
          isNull(subscriptions.deletedAt)
        )
      )
      .returning();

    if (!subscription) {
      throw new Error('Subscription not found');
    }

    // Record history
    await this.db.db.insert(subscriptionHistory).values({
      subscriptionId: data.id,
      action: 'cancel',
      notes: data.reason || 'Customer cancelled',
      occurredAt: new Date(),
      createdBy: data.updated_by,
    });

    return this.formatSubscription(subscription);
  }

  async renewSubscription(data: any) {
    const [subscription] = await this.db.db
      .select()
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.id, data.id),
          eq(subscriptions.tenantId, data.tenant_id),
          isNull(subscriptions.deletedAt)
        )
      )
      .limit(1);

    if (!subscription) {
      throw new Error('Subscription not found');
    }

    // Calculate new period
    const newPeriodStart = subscription.currentPeriodEnd;
    const newPeriodEnd = this.calculatePeriodEnd(newPeriodStart, subscription.billingPeriodId);

    const [renewed] = await this.db.db
      .update(subscriptions)
      .set({
        currentPeriodStart: newPeriodStart,
        currentPeriodEnd: newPeriodEnd,
        updatedBy: data.updated_by,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, data.id))
      .returning();

    // Record history
    await this.db.db.insert(subscriptionHistory).values({
      subscriptionId: data.id,
      action: 'renewal',
      notes: 'Subscription renewed',
      occurredAt: new Date(),
      createdBy: data.updated_by,
    });

    return this.formatSubscription(renewed);
  }

  private calculatePeriodEnd(startDate: string, billingPeriodId: number): string {
    const start = new Date(startDate);
    // Default to 30 days (monthly)
    start.setDate(start.getDate() + 30);
    return start.toISOString().split('T')[0];
  }

  private formatPlan(plan: any) {
    return {
      id: plan.id,
      uuid: plan.uuid,
      tenant_id: plan.tenantId,
      environment_id: plan.environmentId,
      name: plan.name,
      slug: plan.slug,
      description: plan.description || '',
      active: plan.active,
      trial_days: plan.trialDays,
      require_payment_method: plan.requirePaymentMethod,
      metadata: JSON.stringify(plan.metadata || {}),
      version: plan.version,
      created_at: plan.createdAt?.toISOString() || '',
      updated_at: plan.updatedAt?.toISOString() || '',
    };
  }

  private formatSubscription(subscription: any) {
    return {
      id: subscription.id,
      uuid: subscription.uuid,
      tenant_id: subscription.tenantId,
      environment_id: subscription.environmentId,
      customer_id: subscription.customerId,
      plan_id: subscription.planId,
      status_id: subscription.statusId,
      billing_period_id: subscription.billingPeriodId,
      currency_id: subscription.currencyId,
      amount: subscription.amount,
      trial_ends_at: subscription.trialEndsAt || '',
      current_period_start: subscription.currentPeriodStart || '',
      current_period_end: subscription.currentPeriodEnd || '',
      cancelled_at: subscription.cancelledAt || '',
      ended_at: subscription.endedAt || '',
      auto_renew: subscription.autoRenew,
      metadata: JSON.stringify(subscription.metadata || {}),
      created_at: subscription.createdAt?.toISOString() || '',
      updated_at: subscription.updatedAt?.toISOString() || '',
    };
  }
}
