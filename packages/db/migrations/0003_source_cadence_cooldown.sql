ALTER TABLE `sources` ADD `sync_interval_minutes` integer DEFAULT 60 NOT NULL;--> statement-breakpoint
ALTER TABLE `sources` ADD `cooldown_until` integer;--> statement-breakpoint
UPDATE `sources` SET `sync_interval_minutes` = 240 WHERE `slug` = 'linkedin';--> statement-breakpoint
UPDATE `sources` SET `sync_interval_minutes` = 120 WHERE `slug` = 'happymonday';
