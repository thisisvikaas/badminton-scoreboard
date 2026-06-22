import { eq } from "drizzle-orm";
import { assertAdminPin, type AdminPinPayload } from "@/lib/admin-auth";
import { getReadyDb } from "@/db";
import { matches, players, type PlayerRow } from "@/db/schema";
import { HttpError, routeError } from "@/lib/http";
import {
  parseImportMatchPayload,
  parseImportText,
  type ImportMatchInput,
  type ImportMatchPayload,
} from "@/lib/import-results";
import { colorForName, normalizeName, todayIso } from "@/lib/scoreboard";

type ImportPayload = AdminPinPayload & {
  playedOn?: string;
  text?: unknown;
  matches?: ImportMatchPayload[];
};

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as ImportPayload;
    assertAdminPin(payload.adminPin);
    const playedOn = payload.playedOn ?? todayIso();
    const parsedMatches =
      typeof payload.text === "string" && payload.text.trim()
        ? parseImportText(payload.text, playedOn)
        : Array.isArray(payload.matches)
          ? payload.matches.map((match) => parseImportMatchPayload(match, playedOn))
          : [];

    if (!parsedMatches.length) {
      throw new HttpError(400, "At least one match is required.");
    }

    const db = await getReadyDb();
    const imported = [];

    for (const parsed of parsedMatches) {
      const playerRows = await Promise.all(
        [...parsed.teamA, ...parsed.teamB].map((name) => upsertPlayer(db, name))
      );
      const teamAPlayerIds = [playerRows[0].id, playerRows[1].id] as [number, number];
      const teamBPlayerIds = [playerRows[2].id, playerRows[3].id] as [number, number];

      const [match] = await db
        .insert(matches)
        .values(toMatchValues(parsed, teamAPlayerIds, teamBPlayerIds))
        .returning();

      imported.push({
        match,
        players: playerRows,
      });
    }

    return Response.json({ imported }, { status: 201 });
  } catch (error) {
    return routeError(error);
  }
}

function toMatchValues(
  parsed: ImportMatchInput,
  teamAPlayerIds: [number, number],
  teamBPlayerIds: [number, number]
) {
  return {
    playedOn: parsed.playedOn,
    teamAPlayer1Id: teamAPlayerIds[0],
    teamAPlayer2Id: teamAPlayerIds[1],
    teamBPlayer1Id: teamBPlayerIds[0],
    teamBPlayer2Id: teamBPlayerIds[1],
    teamAScore: parsed.teamAScore,
    teamBScore: parsed.teamBScore,
    winnerSide: parsed.winner,
  };
}

async function upsertPlayer(
  db: Awaited<ReturnType<typeof getReadyDb>>,
  name: string
): Promise<PlayerRow> {
  const normalizedName = normalizeName(name);
  const [existingPlayer] = await db
    .select()
    .from(players)
    .where(eq(players.normalizedName, normalizedName))
    .limit(1);

  if (existingPlayer) {
    return existingPlayer;
  }

  const [player] = await db
    .insert(players)
    .values({
      name,
      normalizedName,
      color: colorForName(name),
    })
    .returning();

  return player;
}
