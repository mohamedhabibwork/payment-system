import { pgTable, bigint, varchar, uuid, timestamp, boolean, jsonb, text, integer, decimal, date } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { tenants } from './tenants.schema';
import { customers } from './customers.schema';
import { plans, planFeatures, modules } from './plans.schema';
import { environments, lookups } from './lookups.schema';

export const subscriptions = pgTable('subscriptions', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  environmentId: bigint('environment_id', { mode: 'number' }).notNull().references(() => environments.id),
  customerId: bigint('customer_id', { mode: 'number' }).notNull().references(() => customers.id),
  planId: bigint('plan_id', { mode: 'number' }).notNull().references(() => plans.id),
  statusId: bigint('status_id', { mode: 'number' }).notNull().references(() => lookups.id),
  billingPeriodId: bigint('billing_period_id', { mode: 'number' }).notNull().references(() => lookups.id),
  currencyId: bigint('currency_id', { mode: 'number' }).notNull().references(() => lookups.id),
  amount: decimal('amount', { precision: 10, scale: 2 }).notNull(),
  trialEndsAt: date('trial_ends_at'),
  currentPeriodStart: date('current_period_start').notNull(),
  currentPeriodEnd: date('current_period_end').notNull(),
  cancelledAt: date('cancelled_at'),
  endedAt: date('ended_at'),
  autoRenew: boolean('auto_renew').default(true),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const subscriptionItems = pgTable('subscription_items', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  subscriptionId: bigint('subscription_id', { mode: 'number' }).notNull().references(() => subscriptions.id),
  planFeatureId: bigint('plan_feature_id', { mode: 'number' }).references(() => planFeatures.id),
  moduleId: bigint('module_id', { mode: 'number' }).references(() => modules.id),
  quantity: integer('quantity').default(1),
  amount: decimal('amount', { precision: 10, scale: 2 }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const subscriptionHistory = pgTable('subscription_history', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  subscriptionId: bigint('subscription_id', { mode: 'number' }).notNull().references(() => subscriptions.id),
  fromPlanId: bigint('from_plan_id', { mode: 'number' }).references(() => plans.id),
  toPlanId: bigint('to_plan_id', { mode: 'number' }).references(() => plans.id),
  action: varchar('action', { length: 100 }).notNull(),
  prorationAmount: decimal('proration_amount', { precision: 10, scale: 2 }),
  notes: text('notes'),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow(),
  createdBy: varchar('created_by', { length: 255 }),
});

export const subscriptionsRelations = relations(subscriptions, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [subscriptions.tenantId],
    references: [tenants.id],
  }),
  environment: one(environments, {
    fields: [subscriptions.environmentId],
    references: [environments.id],
  }),
  customer: one(customers, {
    fields: [subscriptions.customerId],
    references: [customers.id],
  }),
  plan: one(plans, {
    fields: [subscriptions.planId],
    references: [plans.id],
  }),
  status: one(lookups, {
    fields: [subscriptions.statusId],
    references: [lookups.id],
  }),
  billingPeriod: one(lookups, {
    fields: [subscriptions.billingPeriodId],
    references: [lookups.id],
  }),
  currency: one(lookups, {
    fields: [subscriptions.currencyId],
    references: [lookups.id],
  }),
  items: many(subscriptionItems),
  history: many(subscriptionHistory),
}));

export const subscriptionItemsRelations = relations(subscriptionItems, ({ one }) => ({
  subscription: one(subscriptions, {
    fields: [subscriptionItems.subscriptionId],
    references: [subscriptions.id],
  }),
  planFeature: one(planFeatures, {
    fields: [subscriptionItems.planFeatureId],
    references: [planFeatures.id],
  }),
  module: one(modules, {
    fields: [subscriptionItems.moduleId],
    references: [modules.id],
  }),
}));

export const subscriptionHistoryRelations = relations(subscriptionHistory, ({ one }) => ({
  subscription: one(subscriptions, {
    fields: [subscriptionHistory.subscriptionId],
    references: [subscriptions.id],
  }),
  fromPlan: one(plans, {
    fields: [subscriptionHistory.fromPlanId],
    references: [plans.id],
  }),
  toPlan: one(plans, {
    fields: [subscriptionHistory.toPlanId],
    references: [plans.id],
  }),
}));
