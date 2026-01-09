import { pgTable, bigint, varchar, uuid, timestamp, boolean, jsonb, text, integer, decimal } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { tenants } from './tenants.schema';
import { environments, lookups } from './lookups.schema';

export const plans = pgTable('plans', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  environmentId: bigint('environment_id', { mode: 'number' }).notNull().references(() => environments.id),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
  description: text('description'),
  active: boolean('active').default(true),
  trialDays: integer('trial_days').default(0),
  requirePaymentMethod: boolean('require_payment_method').default(false),
  metadata: jsonb('metadata'),
  version: integer('version').default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const planPricing = pgTable('plan_pricing', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  planId: bigint('plan_id', { mode: 'number' }).notNull().references(() => plans.id),
  currencyId: bigint('currency_id', { mode: 'number' }).notNull().references(() => lookups.id),
  billingPeriodId: bigint('billing_period_id', { mode: 'number' }).notNull().references(() => lookups.id),
  amount: decimal('amount', { precision: 10, scale: 2 }).notNull(),
  setupFee: decimal('setup_fee', { precision: 10, scale: 2 }).default('0'),
  active: boolean('active').default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const features = pgTable('features', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  environmentId: bigint('environment_id', { mode: 'number' }).notNull().references(() => environments.id),
  name: varchar('name', { length: 255 }).notNull(),
  key: varchar('key', { length: 255 }).notNull(),
  description: text('description'),
  valueType: varchar('value_type', { length: 50 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const planFeatures = pgTable('plan_features', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  planId: bigint('plan_id', { mode: 'number' }).notNull().references(() => plans.id),
  featureId: bigint('feature_id', { mode: 'number' }).notNull().references(() => features.id),
  value: varchar('value', { length: 255 }),
  limit: integer('limit'),
  unlimited: boolean('unlimited').default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const modules = pgTable('modules', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  environmentId: bigint('environment_id', { mode: 'number' }).notNull().references(() => environments.id),
  name: varchar('name', { length: 255 }).notNull(),
  key: varchar('key', { length: 255 }).notNull(),
  description: text('description'),
  active: boolean('active').default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const planModules = pgTable('plan_modules', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  planId: bigint('plan_id', { mode: 'number' }).notNull().references(() => plans.id),
  moduleId: bigint('module_id', { mode: 'number' }).notNull().references(() => modules.id),
  additionalCost: decimal('additional_cost', { precision: 10, scale: 2 }).default('0'),
  currencyId: bigint('currency_id', { mode: 'number' }).references(() => lookups.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const plansRelations = relations(plans, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [plans.tenantId],
    references: [tenants.id],
  }),
  environment: one(environments, {
    fields: [plans.environmentId],
    references: [environments.id],
  }),
  pricing: many(planPricing),
  features: many(planFeatures),
  modules: many(planModules),
}));

export const planPricingRelations = relations(planPricing, ({ one }) => ({
  plan: one(plans, {
    fields: [planPricing.planId],
    references: [plans.id],
  }),
  currency: one(lookups, {
    fields: [planPricing.currencyId],
    references: [lookups.id],
  }),
  billingPeriod: one(lookups, {
    fields: [planPricing.billingPeriodId],
    references: [lookups.id],
  }),
}));

export const featuresRelations = relations(features, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [features.tenantId],
    references: [tenants.id],
  }),
  environment: one(environments, {
    fields: [features.environmentId],
    references: [environments.id],
  }),
  planFeatures: many(planFeatures),
}));

export const planFeaturesRelations = relations(planFeatures, ({ one }) => ({
  plan: one(plans, {
    fields: [planFeatures.planId],
    references: [plans.id],
  }),
  feature: one(features, {
    fields: [planFeatures.featureId],
    references: [features.id],
  }),
}));

export const modulesRelations = relations(modules, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [modules.tenantId],
    references: [tenants.id],
  }),
  environment: one(environments, {
    fields: [modules.environmentId],
    references: [environments.id],
  }),
  planModules: many(planModules),
}));

export const planModulesRelations = relations(planModules, ({ one }) => ({
  plan: one(plans, {
    fields: [planModules.planId],
    references: [plans.id],
  }),
  module: one(modules, {
    fields: [planModules.moduleId],
    references: [modules.id],
  }),
  currency: one(lookups, {
    fields: [planModules.currencyId],
    references: [lookups.id],
  }),
}));
