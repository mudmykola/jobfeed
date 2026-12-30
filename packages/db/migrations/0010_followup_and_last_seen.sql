ALTER TABLE user_job_states ADD COLUMN follow_up_at integer;
ALTER TABLE user_job_states ADD COLUMN interview_stage text;
ALTER TABLE jobs ADD COLUMN last_seen_at integer;

CREATE INDEX IF NOT EXISTS user_job_states_ws_followup_idx
  ON user_job_states (workspace_id, follow_up_at)
  WHERE follow_up_at IS NOT NULL;
