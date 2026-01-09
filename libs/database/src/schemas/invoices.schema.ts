import { pgTable, bigint, varchar, uuid, timestamp, boolean, jsonb, text, integer, decimal, date } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { tenants } from './tenants.schema';
import { customers } from './customers.schema';
import { subscriptions } from './subscriptions.schema';
import { environments, lookups } from './lookups.schema';

export const invoiceTemplates = pgTable('invoice_templates', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  name: varchar('name', { length: 255 }).notNull(),
  htmlTemplate: text('html_template').notNull(),
  cssStyles: text('css_styles'),
  active: boolean('active').default(true),
  isDefault: boolean('is_default').default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const taxConfigurations = pgTable('tax_configurations', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  environmentId: bigint('environment_id', { mode: 'number' }).notNull().references(() => environments.id),
  countryId: bigint('country_id', { mode: 'number' }).notNull().references(() => lookups.id),
  taxTypeId: bigint('tax_type_id', { mode: 'number' }).notNull().references(() => lookups.id),
  name: varchar('name', { length: 255 }).notNull(),
  rate: decimal('rate', { precision: 5, scale: 2 }).notNull(),
  active: boolean('active').default(true),
  effectiveFrom: date('effective_from').notNull(),
  effectiveTo: date('effective_to'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const currencyConfigurations = pgTable('currency_configurations', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  environmentId: bigint('environment_id', { mode: 'number' }).notNull().references(() => environments.id),
  currencyId: bigint('currency_id', { mode: 'number' }).notNull().references(() => lookups.id),
  isDefault: boolean('is_default').default(false),
  exchangeRate: decimal('exchange_rate', { precision: 10, scale: 6 }).default('1.000000'),
  rateUpdatedAt: timestamp('rate_updated_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const invoices = pgTable('invoices', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  customerId: bigint('customer_id', { mode: 'number' }).notNull().references(() => customers.id),
  subscriptionId: bigint('subscription_id', { mode: 'number' }).references(() => subscriptions.id),
  invoiceTemplateId: bigint('invoice_template_id', { mode: 'number' }).references(() => invoiceTemplates.id),
  statusId: bigint('status_id', { mode: 'number' }).notNull().references(() => lookups.id),
  currencyId: bigint('currency_id', { mode: 'number' }).notNull().references(() => lookups.id),
  taxConfigurationId: bigint('tax_configuration_id', { mode: 'number' }).references(() => taxConfigurations.id),
  invoiceNumber: varchar('invoice_number', { length: 100 }).notNull().unique(),
  subtotal: decimal('subtotal', { precision: 10, scale: 2 }).notNull(),
  taxAmount: decimal('tax_amount', { precision: 10, scale: 2 }).default('0'),
  total: decimal('total', { precision: 10, scale: 2 }).notNull(),
  taxInclusive: boolean('tax_inclusive').default(false),
  dueDate: date('due_date').notNull(),
  paidAt: date('paid_at'),
  pdfUrl: varchar('pdf_url', { length: 500 }),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const invoiceLineItems = pgTable('invoice_line_items', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  invoiceId: bigint('invoice_id', { mode: 'number' }).notNull().references(() => invoices.id),
  description: varchar('description', { length: 500 }).notNull(),
  quantity: integer('quantity').default(1),
  unitPrice: decimal('unit_price', { precision: 10, scale: 2 }).notNull(),
  amount: decimal('amount', { precision: 10, scale: 2 }).notNull(),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const invoiceTemplatesRelations = relations(invoiceTemplates, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [invoiceTemplates.tenantId],
    references: [tenants.id],
  }),
  invoices: many(invoices),
}));

export const taxConfigurationsRelations = relations(taxConfigurations, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [taxConfigurations.tenantId],
    references: [tenants.id],
  }),
  environment: one(environments, {
    fields: [taxConfigurations.environmentId],
    references: [environments.id],
  }),
  country: one(lookups, {
    fields: [taxConfigurations.countryId],
    references: [lookups.id],
  }),
  taxType: one(lookups, {
    fields: [taxConfigurations.taxTypeId],
    references: [lookups.id],
  }),
  invoices: many(invoices),
}));

export const currencyConfigurationsRelations = relations(currencyConfigurations, ({ one }) => ({
  tenant: one(tenants, {
    fields: [currencyConfigurations.tenantId],
    references: [tenants.id],
  }),
  environment: one(environments, {
    fields: [currencyConfigurations.environmentId],
    references: [environments.id],
  }),
  currency: one(lookups, {
    fields: [currencyConfigurations.currencyId],
    references: [lookups.id],
  }),
}));

export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [invoices.tenantId],
    references: [tenants.id],
  }),
  customer: one(customers, {
    fields: [invoices.customerId],
    references: [customers.id],
  }),
  subscription: one(subscriptions, {
    fields: [invoices.subscriptionId],
    references: [subscriptions.id],
  }),
  invoiceTemplate: one(invoiceTemplates, {
    fields: [invoices.invoiceTemplateId],
    references: [invoiceTemplates.id],
  }),
  status: one(lookups, {
    fields: [invoices.statusId],
    references: [lookups.id],
  }),
  currency: one(lookups, {
    fields: [invoices.currencyId],
    references: [lookups.id],
  }),
  taxConfiguration: one(taxConfigurations, {
    fields: [invoices.taxConfigurationId],
    references: [taxConfigurations.id],
  }),
  lineItems: many(invoiceLineItems),
}));

export const invoiceLineItemsRelations = relations(invoiceLineItems, ({ one }) => ({
  invoice: one(invoices, {
    fields: [invoiceLineItems.invoiceId],
    references: [invoices.id],
  }),
}));
