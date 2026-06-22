import { sql } from "drizzle-orm";
import {
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const players = pgTable(
  "players",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    color: text("color").notNull(),
    createdAt: timestamp("created_at", { mode: "string" })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("players_normalized_name_idx").on(table.normalizedName),
  ]
);

export const matches = pgTable(
  "matches",
  {
    id: serial("id").primaryKey(),
    playedOn: text("played_on").notNull(),
    teamAPlayer1Id: integer("team_a_player_1_id")
      .notNull()
      .references(() => players.id),
    teamAPlayer2Id: integer("team_a_player_2_id")
      .notNull()
      .references(() => players.id),
    teamBPlayer1Id: integer("team_b_player_1_id")
      .notNull()
      .references(() => players.id),
    teamBPlayer2Id: integer("team_b_player_2_id")
      .notNull()
      .references(() => players.id),
    teamAScore: integer("team_a_score").notNull(),
    teamBScore: integer("team_b_score").notNull(),
    winnerSide: text("winner_side", { enum: ["A", "B"] }).notNull(),
    createdAt: timestamp("created_at", { mode: "string" })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: timestamp("updated_at", { mode: "string" })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("matches_played_on_idx").on(table.playedOn),
    index("matches_winner_side_idx").on(table.winnerSide),
  ]
);

export type PlayerRow = typeof players.$inferSelect;
export type MatchRow = typeof matches.$inferSelect;
