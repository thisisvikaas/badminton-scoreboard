import { eq } from "drizzle-orm";
import { getReadyDb } from "@/db";
import { matches, players, type PlayerRow } from "@/db/schema";
import { HttpError, routeError } from "@/lib/http";
import { colorForName, deriveWinner, normalizeName, todayIso } from "@/lib/scoreboard";

type ImportPayload = {
  playedOn?: string;
  matches?: ImportMatchPayload[];
};

type ImportMatchPayload = {
  playedOn?: string;
  teamA?: unknown;
  teamB?: unknown;
  winner?: unknown;
  teamAScore?: unknown;
  teamBScore?: unknown;
};

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as ImportPayload;
    const playedOn = parseDate(payload.playedOn ?? todayIso());
    const matchPayloads = Array.isArray(payload.matches) ? payload.matches : [];

    if (!matchPayloads.length) {
      throw new HttpError(400, "At least one match is required.");
    }

    const db = await getReadyDb();
    const imported = [];

    for (const matchPayload of matchPayloads) {
      const parsed = parseImportMatch(matchPayload, playedOn);
      const playerRows = await Promise.all(
        [...parsed.teamA, ...parsed.teamB].map((name) => upsertPlayer(db, name))
      );
      const teamAPlayerIds = [playerRows[0].id, playerRows[1].id] as [number, number];
      const teamBPlayerIds = [playerRows[2].id, playerRows[3].id] as [number, number];

      const [match] = await db
        .insert(matches)
        .values({
          playedOn: parsed.playedOn,
          teamAPlayer1Id: teamAPlayerIds[0],
          teamAPlayer2Id: teamAPlayerIds[1],
          teamBPlayer1Id: teamBPlayerIds[0],
          teamBPlayer2Id: teamBPlayerIds[1],
          teamAScore: parsed.teamAScore,
          teamBScore: parsed.teamBScore,
          winnerSide: parsed.winnerSide,
        })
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

function parseImportMatch(match: ImportMatchPayload, fallbackDate: string) {
  const playedOn = parseDate(match.playedOn ?? fallbackDate);
  const teamA = parseTeam(match.teamA, "Team A");
  const teamB = parseTeam(match.teamB, "Team B");
  const allNames = [...teamA, ...teamB].map(normalizeName);

  if (new Set(allNames).size !== 4) {
    throw new HttpError(400, "Each imported match needs four distinct players.");
  }

  const winnerSide = parseWinner(match.winner, teamA, teamB);
  const hasTeamAScore = match.teamAScore !== undefined && match.teamAScore !== null;
  const hasTeamBScore = match.teamBScore !== undefined && match.teamBScore !== null;
  const teamAScore = hasTeamAScore
    ? parseScore(match.teamAScore, "Team A score")
    : winnerSide === "A"
      ? 1
      : 0;
  const teamBScore = hasTeamBScore
    ? parseScore(match.teamBScore, "Team B score")
    : winnerSide === "B"
      ? 1
      : 0;
  const scoreWinner = deriveWinner(teamAScore, teamBScore);

  if (scoreWinner !== winnerSide) {
    throw new HttpError(400, "Winner does not match the supplied scores.");
  }

  return {
    playedOn,
    teamA,
    teamB,
    teamAScore,
    teamBScore,
    winnerSide,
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

function parseTeam(value: unknown, label: string): [string, string] {
  if (!Array.isArray(value) || value.length !== 2) {
    throw new HttpError(400, `${label} must contain exactly two player names.`);
  }

  const names = value.map((name) => cleanName(String(name ?? "")));
  if (!names[0] || !names[1]) {
    throw new HttpError(400, `${label} player names are required.`);
  }

  return names as [string, string];
}

function parseWinner(
  value: unknown,
  teamA: [string, string],
  teamB: [string, string]
) {
  if (value === "A" || value === "B") {
    return value;
  }

  if (Array.isArray(value)) {
    const winnerKey = teamKey(value.map((name) => String(name ?? "")));
    if (winnerKey === teamKey(teamA)) {
      return "A";
    }
    if (winnerKey === teamKey(teamB)) {
      return "B";
    }
  }

  throw new HttpError(400, "Winner must be A, B, or the winning pair names.");
}

function teamKey(names: string[]) {
  return names.map(normalizeName).sort().join("|");
}

function cleanName(value: string) {
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 2) {
    throw new HttpError(400, "Player names must be at least 2 characters.");
  }
  return name;
}

function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, "Match date must use YYYY-MM-DD.");
  }
  return value;
}

function parseScore(value: unknown, label: string) {
  const score = Number(value);
  if (!Number.isInteger(score) || score < 0) {
    throw new HttpError(400, `${label} must be a whole number.`);
  }
  return score;
}
