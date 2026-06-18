import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

let schemaReady: Promise<void> | null = null;

export function getRawDb() {
  if (!env.DB) {
    throw new Error(
      "Cloudflare D1 binding `DB` is unavailable. Set the `d1` field in .openai/hosting.json to `DB` or let your control plane inject the real binding values before using the database."
    );
  }

  return env.DB;
}

export function getDb() {
  const rawDb = getRawDb();
  return drizzle(rawDb, { schema });
}

export async function ensureDatabase() {
  if (!schemaReady) {
    const rawDb = getRawDb();
    schemaReady = rawDb
      .batch([
        rawDb.prepare(
          `CREATE TABLE IF NOT EXISTS players (
            id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
            name TEXT NOT NULL,
            normalized_name TEXT NOT NULL,
            color TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
          )`
        ),
        rawDb.prepare(
          `CREATE UNIQUE INDEX IF NOT EXISTS players_normalized_name_idx
            ON players (normalized_name)`
        ),
        rawDb.prepare(
          `CREATE TABLE IF NOT EXISTS matches (
            id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
            played_on TEXT NOT NULL,
            team_a_player_1_id INTEGER NOT NULL,
            team_a_player_2_id INTEGER NOT NULL,
            team_b_player_1_id INTEGER NOT NULL,
            team_b_player_2_id INTEGER NOT NULL,
            team_a_score INTEGER NOT NULL,
            team_b_score INTEGER NOT NULL,
            winner_side TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
            FOREIGN KEY (team_a_player_1_id) REFERENCES players(id),
            FOREIGN KEY (team_a_player_2_id) REFERENCES players(id),
            FOREIGN KEY (team_b_player_1_id) REFERENCES players(id),
            FOREIGN KEY (team_b_player_2_id) REFERENCES players(id)
          )`
        ),
        rawDb.prepare(
          `CREATE INDEX IF NOT EXISTS matches_played_on_idx
            ON matches (played_on)`
        ),
        rawDb.prepare(
          `CREATE INDEX IF NOT EXISTS matches_winner_side_idx
            ON matches (winner_side)`
        ),
      ])
      .then(() => undefined)
      .catch((error) => {
        schemaReady = null;
        throw error;
      });
  }

  await schemaReady;
}

export async function getReadyDb() {
  await ensureDatabase();
  return getDb();
}
