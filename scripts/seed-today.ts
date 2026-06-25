// Run: node --env-file=.env.local --import tsx scripts/seed-today.ts
import { eq } from "drizzle-orm";
import { getReadyDb } from "../db/index";
import { matches, players } from "../db/schema";
import { normalizeName, colorForName, deriveWinner } from "../lib/scoreboard";

const PLAYED_ON = "2026-06-25";

async function upsertPlayer(db: Awaited<ReturnType<typeof getReadyDb>>, name: string) {
  const [existing] = await db
    .select()
    .from(players)
    .where(eq(players.normalizedName, normalizeName(name)))
    .limit(1);

  if (existing) {
    return existing;
  }

  const [inserted] = await db
    .insert(players)
    .values({
      name,
      normalizedName: normalizeName(name),
      color: colorForName(name),
    })
    .returning();

  return inserted;
}

async function main() {
  const db = await getReadyDb();

  await db.delete(matches).where(eq(matches.playedOn, PLAYED_ON));

  const vikas = await upsertPlayer(db, "Vikas");
  const darsh = await upsertPlayer(db, "Darsh");
  const lalit = await upsertPlayer(db, "Lalit");
  const ritik = await upsertPlayer(db, "Ritik");
  const kavish = await upsertPlayer(db, "Kavish");

  const fixtures = [
    { a1: lalit, a2: kavish, b1: darsh, b2: ritik, teamAScore: 18, teamBScore: 21 },
    { a1: vikas, a2: darsh, b1: lalit, b2: kavish, teamAScore: 21, teamBScore: 15 },
    { a1: vikas, a2: kavish, b1: lalit, b2: ritik, teamAScore: 15, teamBScore: 21 },
    { a1: vikas, a2: ritik, b1: darsh, b2: kavish, teamAScore: 13, teamBScore: 21 },
    { a1: vikas, a2: lalit, b1: darsh, b2: ritik, teamAScore: 21, teamBScore: 16 },
  ];

  const rows = fixtures.map((fixture) => ({
    playedOn: PLAYED_ON,
    teamAPlayer1Id: fixture.a1.id,
    teamAPlayer2Id: fixture.a2.id,
    teamBPlayer1Id: fixture.b1.id,
    teamBPlayer2Id: fixture.b2.id,
    teamAScore: fixture.teamAScore,
    teamBScore: fixture.teamBScore,
    winnerSide: deriveWinner(fixture.teamAScore, fixture.teamBScore),
  }));

  const inserted = await db.insert(matches).values(rows).returning();

  console.log("inserted", inserted.length);
  for (const match of inserted) {
    console.log(
      `${match.playedOn} A[${match.teamAPlayer1Id},${match.teamAPlayer2Id}] ${match.teamAScore}-${match.teamBScore} B[${match.teamBPlayer1Id},${match.teamBPlayer2Id}] winner ${match.winnerSide}`
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
