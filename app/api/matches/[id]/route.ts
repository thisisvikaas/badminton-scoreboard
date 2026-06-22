import { eq, inArray, sql } from "drizzle-orm";
import { getReadyDb } from "@/db";
import { matches, players } from "@/db/schema";
import { assertAdminPin } from "@/lib/admin-auth";
import { HttpError, parseMatchPayload, routeError } from "@/lib/http";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const matchId = await getMatchId(context);
    const body = await request.json();
    assertAdminPin(body.adminPin);
    const payload = parseMatchPayload(body);
    const db = await getReadyDb();
    await ensureMatchExists(db, matchId);
    await ensurePlayersExist(db, [
      ...payload.teamAPlayerIds,
      ...payload.teamBPlayerIds,
    ]);

    const [match] = await db
      .update(matches)
      .set({
        playedOn: payload.playedOn,
        teamAPlayer1Id: payload.teamAPlayerIds[0],
        teamAPlayer2Id: payload.teamAPlayerIds[1],
        teamBPlayer1Id: payload.teamBPlayerIds[0],
        teamBPlayer2Id: payload.teamBPlayerIds[1],
        teamAScore: payload.teamAScore,
        teamBScore: payload.teamBScore,
        winnerSide: payload.winnerSide,
        updatedAt: sql`CURRENT_TIMESTAMP`,
      })
      .where(eq(matches.id, matchId))
      .returning();

    return Response.json({ match });
  } catch (error) {
    return routeError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const matchId = await getMatchId(context);
    const body = await _request.json().catch(() => ({}));
    assertAdminPin(body.adminPin);
    const db = await getReadyDb();
    await ensureMatchExists(db, matchId);
    await db.delete(matches).where(eq(matches.id, matchId));
    return Response.json({ ok: true });
  } catch (error) {
    return routeError(error);
  }
}

async function getMatchId(context: RouteContext) {
  const params = await context.params;
  const matchId = Number(params.id);
  if (!Number.isInteger(matchId) || matchId < 1) {
    throw new HttpError(400, "Match id must be a positive integer.");
  }
  return matchId;
}

async function ensureMatchExists(
  db: Awaited<ReturnType<typeof getReadyDb>>,
  matchId: number
) {
  const [match] = await db
    .select({ id: matches.id })
    .from(matches)
    .where(eq(matches.id, matchId))
    .limit(1);

  if (!match) {
    throw new HttpError(404, "Match not found.");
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
