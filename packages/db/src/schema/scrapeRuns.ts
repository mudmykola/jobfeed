import type { ScrapeRunStatus, SourceSlug } from '@jobfeed/shared';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const scrapeRuns = sqliteTable(
  'scrape_runs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    source: text('source').$type<SourceSlug>().notNull(),
    status: text('status').$type<ScrapeRunStatus>().notNull(),
    jobsFound: integer('jobs_found').notNull().default(0),
    jobsCreated: integer('jobs_created').notNull().default(0),
    durationMs: integer('duration_ms').notNull().default(0),
    errorMessage: text('error_message'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [index('scrape_runs_created_at_idx').on(table.createdAt)]
);

export type ScrapeRunRow = typeof scrapeRuns.$inferSelect;
export type NewScrapeRunRow = typeof scrapeRuns.$inferInsert;
