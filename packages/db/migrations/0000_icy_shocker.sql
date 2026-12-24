CREATE TABLE `sources` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`base_url` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`parser_type` text DEFAULT 'html' NOT NULL,
	`last_synced_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sources_slug_unique` ON `sources` (`slug`);--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source` text NOT NULL,
	`external_id` text NOT NULL,
	`title` text NOT NULL,
	`company` text NOT NULL,
	`salary_min` integer,
	`salary_max` integer,
	`currency` text,
	`location` text,
	`experience_years` integer,
	`tags` text DEFAULT '[]' NOT NULL,
	`description_snippet` text NOT NULL,
	`full_description` text,
	`url` text NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`published_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`source`) REFERENCES `sources`(`slug`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `jobs_source_external_id_unique` ON `jobs` (`source`,`external_id`);--> statement-breakpoint
CREATE INDEX `jobs_source_idx` ON `jobs` (`source`);--> statement-breakpoint
CREATE INDEX `jobs_status_idx` ON `jobs` (`status`);--> statement-breakpoint
CREATE INDEX `jobs_published_at_idx` ON `jobs` (`published_at`);--> statement-breakpoint
CREATE TABLE `scrape_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source` text NOT NULL,
	`status` text NOT NULL,
	`jobs_found` integer DEFAULT 0 NOT NULL,
	`jobs_created` integer DEFAULT 0 NOT NULL,
	`duration_ms` integer DEFAULT 0 NOT NULL,
	`error_message` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `scrape_runs_created_at_idx` ON `scrape_runs` (`created_at`);