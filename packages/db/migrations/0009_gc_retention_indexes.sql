ALTER TABLE user_job_states ADD COLUMN archived_at integer;

CREATE TABLE IF NOT EXISTS retention_rollups (
  bucket_key text PRIMARY KEY NOT NULL,
  kind text NOT NULL,
  scope_id text NOT NULL,
  period_month text NOT NULL,
  metric_key text NOT NULL,
  count integer NOT NULL DEFAULT 0,
  updated_at integer NOT NULL
);

CREATE INDEX IF NOT EXISTS retention_rollups_kind_scope_idx
  ON retention_rollups (kind, scope_id, period_month);

CREATE INDEX IF NOT EXISTS user_job_states_gc_hidden_idx
  ON user_job_states (status, skipped_at)
  WHERE status = 'hidden';

CREATE INDEX IF NOT EXISTS user_job_states_gc_archived_idx
  ON user_job_states (archived_at)
  WHERE archived_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS jobs_gc_compact_desc_idx
  ON jobs (published_at)
  WHERE full_description IS NOT NULL AND source != 'manual';

CREATE INDEX IF NOT EXISTS workspaces_updated_at_idx
  ON workspaces (updated_at);
