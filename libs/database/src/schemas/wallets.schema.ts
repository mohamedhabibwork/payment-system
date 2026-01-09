import { pgTable, bigint, varchar, uuid, timestamp, boolean, jsonb, text, decimal } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { tenants } from './tenants.schema';
import { customers } from './customers.schema';
import { subscriptions } from './subscriptions.schema';
import { lookups } from './lookups.schema';

export const wallets = pgTable('wallets', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  customerId: bigint('customer_id', { mode: 'number' }).notNull().references(() => customers.id),
  currencyId: bigint('currency_id', { mode: 'number' }).notNull().references(() => lookups.id),
  walletTypeId: bigint('wallet_type_id', { mode: 'number' }).notNull().references(() => lookups.id),
  walletAddress: varchar('wallet_address', { length: 500 }),
  balance: decimal('balance', { precision: 20, scale: 8 }).default('0').notNull(),
  reservedBalance: decimal('reserved_balance', { precision: 20, scale: 8 }).default('0').notNull(),
  availableBalance: decimal('available_balance', { precision: 20, scale: 8 }).default('0').notNull(),
  isDefault: boolean('is_default').default(false),
  active: boolean('active').default(true),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const walletTransactions = pgTable('wallet_transactions', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  tenantId: bigint('tenant_id', { mode: 'number' }).notNull().references(() => tenants.id),
  walletId: bigint('wallet_id', { mode: 'number' }).notNull().references(() => wallets.id),
  transactionTypeId: bigint('transaction_type_id', { mode: 'number' }).notNull().references(() => lookups.id),
  statusId: bigint('status_id', { mode: 'number' }).notNull().references(() => lookups.id),
  relatedSubscriptionId: bigint('related_subscription_id', { mode: 'number' }).references(() => subscriptions.id),
  relatedInvoiceId: bigint('related_invoice_id', { mode: 'number' }),
  relatedTransactionId: bigint('related_transaction_id', { mode: 'number' }),
  referenceId: varchar('reference_id', { length: 255 }).notNull().unique(),
  amount: decimal('amount', { precision: 20, scale: 8 }).notNull(),
  fee: decimal('fee', { precision: 20, scale: 8 }).default('0'),
  netAmount: decimal('net_amount', { precision: 20, scale: 8 }).notNull(),
  balanceBefore: decimal('balance_before', { precision: 20, scale: 8 }).notNull(),
  balanceAfter: decimal('balance_after', { precision: 20, scale: 8 }).notNull(),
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

export const walletsRelations = relations(wallets, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [wallets.tenantId],
    references: [tenants.id],
  }),
  customer: one(customers, {
    fields: [wallets.customerId],
    references: [customers.id],
  }),
  currency: one(lookups, {
    fields: [wallets.currencyId],
    references: [lookups.id],
  }),
  walletType: one(lookups, {
    fields: [wallets.walletTypeId],
    references: [lookups.id],
  }),
  transactions: many(walletTransactions),
}));

export const walletTransactionsRelations = relations(walletTransactions, ({ one }) => ({
  tenant: one(tenants, {
    fields: [walletTransactions.tenantId],
    references: [tenants.id],
  }),
  wallet: one(wallets, {
    fields: [walletTransactions.walletId],
    references: [wallets.id],
  }),
  transactionType: one(lookups, {
    fields: [walletTransactions.transactionTypeId],
    references: [lookups.id],
  }),
  status: one(lookups, {
    fields: [walletTransactions.statusId],
    references: [lookups.id],
  }),
  relatedSubscription: one(subscriptions, {
    fields: [walletTransactions.relatedSubscriptionId],
    references: [subscriptions.id],
  }),
}));
