import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const players = sqliteTable(
  "players",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    color: text("color").notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    normalizedNameIdx: uniqueIndex("players_normalized_name_idx").on(
      table.normalizedName
    ),
  })
);

export const matches = sqliteTable(
  "matches",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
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
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    playedOnIdx: index("matches_played_on_idx").on(table.playedOn),
    winnerSideIdx: index("matches_winner_side_idx").on(table.winnerSide),
  })
);

export type PlayerRow = typeof players.$inferSelect;
export type MatchRow = typeof matches.$inferSelect;
