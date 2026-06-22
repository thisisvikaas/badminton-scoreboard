import { desc, inArray } from "drizzle-orm";
import { getReadyDb } from "@/db";
import { matches, players } from "@/db/schema";
import { assertAdminPin } from "@/lib/admin-auth";
import { HttpError, parseMatchPayload, routeError } from "@/lib/http";

export async function GET() {
  try {
    const db = await getReadyDb();
    const rows = await db
      .select()
      .from(matches)
      .orderBy(desc(matches.playedOn), desc(matches.createdAt), desc(matches.id))
      .limit(50);

    return Response.json({ matches: rows });
  } catch (error) {
    return routeError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    assertAdminPin(body.adminPin);
    const payload = parseMatchPayload(body);
    const db = await getReadyDb();
    await ensurePlayersExist(db, [
      ...payload.teamAPlayerIds,
      ...payload.teamBPlayerIds,
    ]);

    const [match] = await db
      .insert(matches)
      .values({
        playedOn: payload.playedOn,
        teamAPlayer1Id: payload.teamAPlayerIds[0],
        teamAPlayer2Id: payload.teamAPlayerIds[1],
        teamBPlayer1Id: payload.teamBPlayerIds[0],
        teamBPlayer2Id: payload.teamBPlayerIds[1],
        teamAScore: payload.teamAScore,
        teamBScore: payload.teamBScore,
        winnerSide: payload.winnerSide,
      })
      .returning();

    return Response.json({ match }, { status: 201 });
  } catch (error) {
    return routeError(error);
  }
}

async function ensurePlayersExist(
  db: Awaited<ReturnType<typeof getReadyDb>>,
  playerIds: number[]
) {
  const rows = await db
    .select({ id: players.id })
    .from(players)
    .where(inArray(players.id, playerIds));

  if (rows.length !== playerIds.length) {
    throw new HttpError(400, "Every selected player must exist.");
  }
}
