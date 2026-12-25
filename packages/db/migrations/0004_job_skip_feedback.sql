ALTER TABLE `jobs` ADD COLUMN `skip_reason` text;
ALTER TABLE `jobs` ADD COLUMN `skipped_at` integer;
CREATE INDEX IF NOT EXISTS `jobs_skipped_at_idx` ON `jobs` (`skipped_at`);
