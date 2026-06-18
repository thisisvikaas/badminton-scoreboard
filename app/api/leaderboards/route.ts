import { asc, desc } from "drizzle-orm";
import { getReadyDb } from "@/db";
import { matches, players } from "@/db/schema";
import { buildLeaderboards, parsePeriod, todayIso } from "@/lib/scoreboard";
import { routeError } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const period = parsePeriod(url.searchParams.get("period"));
    const date = url.searchParams.get("date") ?? todayIso();
    const db = await getReadyDb();
    const [playerRows, matchRows] = await Promise.all([
      db.select().from(players).orderBy(asc(players.name)),
      db
        .select()
        .from(matches)
        .orderBy(desc(matches.playedOn), desc(matches.createdAt), desc(matches.id)),
    ]);

    return Response.json(buildLeaderboards(playerRows, matchRows, period, date));
  } catch (error) {
    return routeError(error);
  }
}
