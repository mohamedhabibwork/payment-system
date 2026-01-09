import { pgTable, bigint, varchar, uuid, timestamp, boolean, jsonb, text, integer, decimal } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { tenants } from './tenants.schema';
import { customers } from './customers.schema';
import { subscriptions } from './subscriptions.schema';
import { environments, lookups } from './lookups.schema';

export const paymentGateways = pgTable('payment_gateways', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  gatewayTypeId: bigint('gateway_type_id', { mode: 'number' }).notNull().references(() => lookups.id),
  environmentId: bigint('environment_id', { mode: 'number' }).notNull().references(() => environments.id),
  name: varchar('name', { length: 255 }).notNull(),
  credentials: jsonb('credentials'),
  settings: jsonb('settings'),
  active: boolean('active').default(true),
  priority: integer('priority').default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const paymentMethods = pgTable('payment_methods', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  customerId: bigint('customer_id', { mode: 'number' }).notNull().references(() => customers.id),
  paymentMethodTypeId: bigint('payment_method_type_id', { mode: 'number' }).notNull().references(() => lookups.id),
  paymentGatewayId: bigint('payment_gateway_id', { mode: 'number' }).notNull().references(() => paymentGateways.id),
  gatewayToken: varchar('gateway_token', { length: 500 }).notNull(),
  lastFour: varchar('last_four', { length: 4 }),
  brand: varchar('brand', { length: 50 }),
  expMonth: integer('exp_month'),
  expYear: integer('exp_year'),
  isDefault: boolean('is_default').default(false),
  active: boolean('active').default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const transactions = pgTable('transactions', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  customerId: bigint('customer_id', { mode: 'number' }).notNull().references(() => customers.id),
  subscriptionId: bigint('subscription_id', { mode: 'number' }).references(() => subscriptions.id),
  invoiceId: bigint('invoice_id', { mode: 'number' }),
  paymentMethodId: bigint('payment_method_id', { mode: 'number' }).references(() => paymentMethods.id),
  paymentGatewayId: bigint('payment_gateway_id', { mode: 'number' }).notNull().references(() => paymentGateways.id),
  statusId: bigint('status_id', { mode: 'number' }).notNull().references(() => lookups.id),
  currencyId: bigint('currency_id', { mode: 'number' }).notNull().references(() => lookups.id),
  gatewayTransactionId: varchar('gateway_transaction_id', { length: 255 }),
  amount: decimal('amount', { precision: 10, scale: 2 }).notNull(),
  fee: decimal('fee', { precision: 10, scale: 2 }).default('0'),
  netAmount: decimal('net_amount', { precision: 10, scale: 2 }).notNull(),
  description: text('description'),
  metadata: jsonb('metadata'),
  processedAt: timestamp('processed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const webhookEvents = pgTable('webhook_events', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  eventTypeId: bigint('event_type_id', { mode: 'number' }).notNull().references(() => lookups.id),
  resourceType: varchar('resource_type', { length: 100 }).notNull(),
  resourceId: bigint('resource_id', { mode: 'number' }),
  payload: jsonb('payload').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  createdBy: varchar('created_by', { length: 255 }),
});

export const webhookDeliveries = pgTable('webhook_deliveries', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  webhookEventId: bigint('webhook_event_id', { mode: 'number' }).notNull().references(() => webhookEvents.id),
  endpointUrl: varchar('endpoint_url', { length: 500 }).notNull(),
  attemptNumber: integer('attempt_number').notNull(),
  responseStatus: integer('response_status'),
  responseBody: text('response_body'),
  success: boolean('success').default(false),
  deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  createdBy: varchar('created_by', { length: 255 }),
});

export const paymentGatewaysRelations = relations(paymentGateways, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [paymentGateways.tenantId],
    references: [tenants.id],
  }),
  environment: one(environments, {
    fields: [paymentGateways.environmentId],
    references: [environments.id],
  }),
  gatewayType: one(lookups, {
    fields: [paymentGateways.gatewayTypeId],
    references: [lookups.id],
  }),
  paymentMethods: many(paymentMethods),
  transactions: many(transactions),
}));

export const paymentMethodsRelations = relations(paymentMethods, ({ one, many }) => ({
  customer: one(customers, {
    fields: [paymentMethods.customerId],
    references: [customers.id],
  }),
  paymentMethodType: one(lookups, {
    fields: [paymentMethods.paymentMethodTypeId],
    references: [lookups.id],
  }),
  paymentGateway: one(paymentGateways, {
    fields: [paymentMethods.paymentGatewayId],
    references: [paymentGateways.id],
  }),
  transactions: many(transactions),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  tenant: one(tenants, {
    fields: [transactions.tenantId],
    references: [tenants.id],
  }),
  customer: one(customers, {
    fields: [transactions.customerId],
    references: [customers.id],
  }),
  subscription: one(subscriptions, {
    fields: [transactions.subscriptionId],
    references: [subscriptions.id],
  }),
  paymentMethod: one(paymentMethods, {
    fields: [transactions.paymentMethodId],
    references: [paymentMethods.id],
  }),
  paymentGateway: one(paymentGateways, {
    fields: [transactions.paymentGatewayId],
    references: [paymentGateways.id],
  }),
  status: one(lookups, {
    fields: [transactions.statusId],
    references: [lookups.id],
  }),
  currency: one(lookups, {
    fields: [transactions.currencyId],
    references: [lookups.id],
  }),
}));

export const webhookEventsRelations = relations(webhookEvents, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [webhookEvents.tenantId],
    references: [tenants.id],
  }),
  eventType: one(lookups, {
    fields: [webhookEvents.eventTypeId],
    references: [lookups.id],
  }),
  deliveries: many(webhookDeliveries),
}));

export const webhookDeliveriesRelations = relations(webhookDeliveries, ({ one }) => ({
  webhookEvent: one(webhookEvents, {
    fields: [webhookDeliveries.webhookEventId],
    references: [webhookEvents.id],
  }),
}));
