CREATE TABLE IF NOT EXISTS workspaces (
  id text PRIMARY KEY NOT NULL,
  sync_key text NOT NULL UNIQUE,
  profile_json text,
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS workspaces_sync_key_unique ON workspaces (sync_key);

CREATE TABLE IF NOT EXISTS user_job_states (
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  job_id integer NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'new',
  notes text,
  contact text,
  skip_reason text,
  skipped_at integer,
  applied_at integer,
  first_response_at integer,
  stage_updated_at integer,
  created_at integer NOT NULL,
  PRIMARY KEY (workspace_id, job_id)
);

CREATE INDEX IF NOT EXISTS user_job_states_ws_status_idx ON user_job_states (workspace_id, status);
CREATE INDEX IF NOT EXISTS user_job_states_ws_skipped_idx ON user_job_states (workspace_id, skipped_at);
CREATE INDEX IF NOT EXISTS user_job_states_job_idx ON user_job_states (job_id);

-- Мігруємо наявні персональні дії з таблиці jobs у виділений простір власника без втрати даних
INSERT OR IGNORE INTO workspaces (id, sync_key, profile_json, created_at, updated_at)
SELECT
  'ws_legacy_owner',
  'JF-' || upper(hex(randomblob(2))) || '-' || upper(hex(randomblob(2))) || '-' || upper(hex(randomblob(2))),
  NULL,
  CAST(unixepoch('now') * 1000 AS integer),
  CAST(unixepoch('now') * 1000 AS integer)
WHERE EXISTS (
  SELECT 1 FROM jobs
  WHERE status != 'new'
     OR notes IS NOT NULL
     OR contact IS NOT NULL
     OR skip_reason IS NOT NULL
     OR applied_at IS NOT NULL
     OR source = 'manual'
);

INSERT OR IGNORE INTO user_job_states (
  workspace_id,
  job_id,
  status,
  notes,
  contact,
  skip_reason,
  skipped_at,
  applied_at,
  first_response_at,
  stage_updated_at,
  created_at
)
SELECT
  'ws_legacy_owner',
  id,
  status,
  notes,
  contact,
  skip_reason,
  skipped_at,
  applied_at,
  first_response_at,
  stage_updated_at,
  created_at
FROM jobs
WHERE status != 'new'
   OR notes IS NOT NULL
   OR contact IS NOT NULL
   OR skip_reason IS NOT NULL
   OR applied_at IS NOT NULL
   OR source = 'manual';
