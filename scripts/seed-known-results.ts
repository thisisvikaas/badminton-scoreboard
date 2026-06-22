import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../db/schema";
import { matches, players, type PlayerRow } from "../db/schema";
import { parseImportText } from "../lib/import-results";
import { colorForName, normalizeName } from "../lib/scoreboard";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to seed known results.");
}

const db = drizzle(databaseUrl, { schema });
const knownResults = parseImportText(
  "Darsh and Hrithik vs Vikas and Lalit. Vikas and Lalit won 3 games 21-17. Darsh and Hrithik won 2 games 21-17.",
  "2026-06-22"
);

for (const result of knownResults) {
  const playerRows = await Promise.all(
    [...result.teamA, ...result.teamB].map((name) => upsertPlayer(name))
  );

  await db.insert(matches).values({
    playedOn: result.playedOn,
    teamAPlayer1Id: playerRows[0].id,
    teamAPlayer2Id: playerRows[1].id,
    teamBPlayer1Id: playerRows[2].id,
    teamBPlayer2Id: playerRows[3].id,
    teamAScore: result.teamAScore,
    teamBScore: result.teamBScore,
    winnerSide: result.winner,
  });
}

console.log(`Seeded ${knownResults.length} known June 22 matches.`);

async function upsertPlayer(name: string): Promise<PlayerRow> {
  const normalizedName = normalizeName(name);
  await db
    .insert(players)
    .values({
      name,
      normalizedName,
      color: colorForName(name),
    })
    .onConflictDoNothing({ target: players.normalizedName });

  const [player] = await db
    .select()
    .from(players)
    .where(eq(players.normalizedName, normalizedName))
    .limit(1);

  if (!player) {
    throw new Error(`Unable to upsert player ${name}.`);
  }

  return player;
}
