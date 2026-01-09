import { pgTable, bigint, varchar, uuid, timestamp, boolean, integer, jsonb, text } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const lookupTypes = pgTable('lookup_types', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  name: varchar('name', { length: 255 }).notNull().unique(),
  key: varchar('key', { length: 100 }).notNull().unique(),
  description: text('description'),
  systemDefined: boolean('system_defined').default(true),
  active: boolean('active').default(true),
  sortOrder: integer('sort_order').default(0),
  metadata: jsonb('metadata'),
  parentId: bigint('parent_id', { mode: 'number' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const lookups = pgTable('lookups', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  lookupTypeId: bigint('lookup_type_id', { mode: 'number' }).notNull().references(() => lookupTypes.id),
  code: varchar('code', { length: 100 }).notNull(),
  displayName: varchar('display_name', { length: 255 }).notNull(),
  sortOrder: integer('sort_order').default(0),
  parentId: bigint('parent_id', { mode: 'number' }),
  active: boolean('active').default(true),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const environments = pgTable('environments', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid('uuid').defaultRandom().notNull().unique(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  key: varchar('key', { length: 50 }).notNull().unique(),
  description: text('description'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: varchar('created_by', { length: 255 }),
  updatedBy: varchar('updated_by', { length: 255 }),
  deletedBy: varchar('deleted_by', { length: 255 }),
});

export const lookupTypesRelations = relations(lookupTypes, ({ many }) => ({
  lookups: many(lookups),
}));

export const lookupsRelations = relations(lookups, ({ one }) => ({
  lookupType: one(lookupTypes, {
    fields: [lookups.lookupTypeId],
    references: [lookupTypes.id],
  }),
}));
