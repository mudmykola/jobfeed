import type { ParserType, SourceSlug } from '@jobfeed/shared';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const sources = sqliteTable('sources', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').$type<SourceSlug>().notNull().unique(),
  name: text('name').notNull(),
  baseUrl: text('base_url').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  parserType: text('parser_type').$type<ParserType>().notNull().default('html'),
  syncIntervalMinutes: integer('sync_interval_minutes').notNull().default(60),
  cooldownUntil: integer('cooldown_until', { mode: 'timestamp_ms' }),
  lastSyncedAt: integer('last_synced_at', { mode: 'timestamp_ms' })
});

export type SourceRow = typeof sources.$inferSelect;
export type NewSourceRow = typeof sources.$inferInsert;
