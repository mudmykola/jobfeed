import type {
  AnalyticsWorkFormat,
  Currency,
  JobStatus,
  PrecomputedRedFlagMeta,
  SkipReason,
  SourceSlug
} from '@jobfeed/shared';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sources } from './sources.ts';

export const jobs = sqliteTable(
  'jobs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    source: text('source')
      .$type<SourceSlug>()
      .notNull()
      .references(() => sources.slug, { onDelete: 'cascade' }),
    externalId: text('external_id').notNull(),
    title: text('title').notNull(),
    company: text('company').notNull(),
    salaryMin: integer('salary_min'),
    salaryMax: integer('salary_max'),
    currency: text('currency').$type<Currency>(),
    location: text('location'),
    experienceYears: integer('experience_years'),
    tags: text('tags', { mode: 'json' }).$type<string[]>().notNull().default([]),
    descriptionSnippet: text('description_snippet').notNull(),
    fullDescription: text('full_description'),
    url: text('url').notNull(),
    status: text('status').$type<JobStatus>().notNull().default('new'),
    notes: text('notes'),
    contact: text('contact'),
    skipReason: text('skip_reason').$type<SkipReason>(),
    skippedAt: integer('skipped_at', { mode: 'timestamp_ms' }),
    appliedAt: integer('applied_at', { mode: 'timestamp_ms' }),
    firstResponseAt: integer('first_response_at', { mode: 'timestamp_ms' }),
    stageUpdatedAt: integer('stage_updated_at', { mode: 'timestamp_ms' }),
    publishedAt: integer('published_at', { mode: 'timestamp_ms' }).notNull(),
    lastSeenAt: integer('last_seen_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    extractedSkills: text('extracted_skills', { mode: 'json' }).$type<string[] | null>(),
    workFormat: text('work_format').$type<AnalyticsWorkFormat | null>(),
    redFlagMeta: text('red_flag_meta', { mode: 'json' }).$type<PrecomputedRedFlagMeta | null>()
  },
  (table) => [
    uniqueIndex('jobs_source_external_id_unique').on(table.source, table.externalId),
    index('jobs_source_idx').on(table.source),
    index('jobs_status_idx').on(table.status),
    index('jobs_published_at_idx').on(table.publishedAt),
    index('jobs_skipped_at_idx').on(table.skippedAt)
  ]
);

export type JobRow = typeof jobs.$inferSelect;
export type NewJobRow = typeof jobs.$inferInsert;
