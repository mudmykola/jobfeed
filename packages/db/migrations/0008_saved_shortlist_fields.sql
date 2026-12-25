ALTER TABLE user_job_states ADD COLUMN saved_at integer;
ALTER TABLE user_job_states ADD COLUMN save_intent text;
UPDATE user_job_states SET saved_at = COALESCE(stage_updated_at, created_at) WHERE status = 'saved' AND saved_at IS NULL;
