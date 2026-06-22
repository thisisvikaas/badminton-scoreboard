CREATE TABLE "matches" (
	"id" serial PRIMARY KEY NOT NULL,
	"played_on" text NOT NULL,
	"team_a_player_1_id" integer NOT NULL,
	"team_a_player_2_id" integer NOT NULL,
	"team_b_player_1_id" integer NOT NULL,
	"team_b_player_2_id" integer NOT NULL,
	"team_a_score" integer NOT NULL,
	"team_b_score" integer NOT NULL,
	"winner_side" text NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "players" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"color" text NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_team_a_player_1_id_players_id_fk" FOREIGN KEY ("team_a_player_1_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_team_a_player_2_id_players_id_fk" FOREIGN KEY ("team_a_player_2_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_team_b_player_1_id_players_id_fk" FOREIGN KEY ("team_b_player_1_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_team_b_player_2_id_players_id_fk" FOREIGN KEY ("team_b_player_2_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "matches_played_on_idx" ON "matches" USING btree ("played_on");--> statement-breakpoint
CREATE INDEX "matches_winner_side_idx" ON "matches" USING btree ("winner_side");--> statement-breakpoint
CREATE UNIQUE INDEX "players_normalized_name_idx" ON "players" USING btree ("normalized_name");