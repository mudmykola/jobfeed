import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export type RetentionRollupKind = 'scrape_run' | 'skip_reason';

export const retentionRollups = sqliteTable(
  'retention_rollups',
  {
    bucketKey: text('bucket_key').primaryKey(),
    kind: text('kind').$type<RetentionRollupKind>().notNull(),
    scopeId: text('scope_id').notNull(),
    periodMonth: text('period_month').notNull(),
    metricKey: text('metric_key').notNull(),
    count: integer('count').notNull().default(0),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [
    index('retention_rollups_kind_scope_idx').on(table.kind, table.scopeId, table.periodMonth)
  ]
);

export type RetentionRollupRow = typeof retentionRollups.$inferSelect;
export type NewRetentionRollupRow = typeof retentionRollups.$inferInsert;
