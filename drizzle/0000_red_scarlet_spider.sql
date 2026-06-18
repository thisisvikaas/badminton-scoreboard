CREATE TABLE `matches` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`played_on` text NOT NULL,
	`team_a_player_1_id` integer NOT NULL,
	`team_a_player_2_id` integer NOT NULL,
	`team_b_player_1_id` integer NOT NULL,
	`team_b_player_2_id` integer NOT NULL,
	`team_a_score` integer NOT NULL,
	`team_b_score` integer NOT NULL,
	`winner_side` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`team_a_player_1_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`team_a_player_2_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`team_b_player_1_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`team_b_player_2_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `matches_played_on_idx` ON `matches` (`played_on`);--> statement-breakpoint
CREATE INDEX `matches_winner_side_idx` ON `matches` (`winner_side`);--> statement-breakpoint
CREATE TABLE `players` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`normalized_name` text NOT NULL,
	`color` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `players_normalized_name_idx` ON `players` (`normalized_name`);