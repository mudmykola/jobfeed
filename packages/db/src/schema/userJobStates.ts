import type { InterviewStage, JobStatus, SaveIntent, SkipReason } from '@jobfeed/shared';
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { jobs } from './jobs.ts';
import { workspaces } from './workspaces.ts';

export const userJobStates = sqliteTable(
  'user_job_states',
  {
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    jobId: integer('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    status: text('status').$type<JobStatus>().notNull().default('new'),
    notes: text('notes'),
    contact: text('contact'),
    skipReason: text('skip_reason').$type<SkipReason>(),
    skippedAt: integer('skipped_at', { mode: 'timestamp_ms' }),
    savedAt: integer('saved_at', { mode: 'timestamp_ms' }),
    saveIntent: text('save_intent').$type<SaveIntent>(),
    appliedAt: integer('applied_at', { mode: 'timestamp_ms' }),
    firstResponseAt: integer('first_response_at', { mode: 'timestamp_ms' }),
    followUpAt: integer('follow_up_at', { mode: 'timestamp_ms' }),
    interviewStage: text('interview_stage').$type<InterviewStage>(),
    stageUpdatedAt: integer('stage_updated_at', { mode: 'timestamp_ms' }),
    archivedAt: integer('archived_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.jobId] }),
    index('user_job_states_ws_status_idx').on(table.workspaceId, table.status),
    index('user_job_states_ws_skipped_idx').on(table.workspaceId, table.skippedAt),
    index('user_job_states_job_idx').on(table.jobId)
  ]
);

export type UserJobStateRow = typeof userJobStates.$inferSelect;
export type NewUserJobStateRow = typeof userJobStates.$inferInsert;
