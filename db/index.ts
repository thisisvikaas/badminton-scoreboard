import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

let db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required for the scoreboard database.");
  }

  db ??= drizzle(databaseUrl, { schema });
  return db;
}

export async function getReadyDb() {
  return getDb();
}
