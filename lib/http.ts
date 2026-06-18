import { deriveWinner, type WinnerSide } from "./scoreboard";

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type MatchPayload = {
  playedOn?: string;
  teamAPlayerIds?: unknown;
  teamBPlayerIds?: unknown;
  teamAScore?: unknown;
  teamBScore?: unknown;
};

export type ValidMatchPayload = {
  playedOn: string;
  teamAPlayerIds: [number, number];
  teamBPlayerIds: [number, number];
  teamAScore: number;
  teamBScore: number;
  winnerSide: WinnerSide;
};

export function parseMatchPayload(payload: MatchPayload): ValidMatchPayload {
  const playedOn = parsePlayedOn(payload.playedOn);
  const teamAPlayerIds = parsePlayerPair(payload.teamAPlayerIds, "Team A");
  const teamBPlayerIds = parsePlayerPair(payload.teamBPlayerIds, "Team B");
  const allPlayerIds = [...teamAPlayerIds, ...teamBPlayerIds];

  if (new Set(allPlayerIds).size !== 4) {
    throw new HttpError(400, "A doubles match needs four distinct players.");
  }

  const teamAScore = parseScore(payload.teamAScore, "Team A score");
  const teamBScore = parseScore(payload.teamBScore, "Team B score");

  return {
    playedOn,
    teamAPlayerIds,
    teamBPlayerIds,
    teamAScore,
    teamBScore,
    winnerSide: deriveWinner(teamAScore, teamBScore),
  };
}

export function routeError(error: unknown) {
  if (error instanceof HttpError) {
    return Response.json({ error: error.message }, { status: error.status });
  }

  const message = error instanceof Error ? error.message : "Unexpected error";
  return Response.json({ error: message }, { status: 500 });
}

function parsePlayedOn(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, "Match date must use YYYY-MM-DD.");
  }
  return value;
}

function parsePlayerPair(value: unknown, label: string): [number, number] {
  if (!Array.isArray(value) || value.length !== 2) {
    throw new HttpError(400, `${label} must have exactly two players.`);
  }

  const parsed = value.map((id) => Number(id));
  if (!parsed.every((id) => Number.isInteger(id) && id > 0)) {
    throw new HttpError(400, `${label} player ids must be positive integers.`);
  }

  if (parsed[0] === parsed[1]) {
    throw new HttpError(400, `${label} cannot use the same player twice.`);
  }

  return parsed as [number, number];
}

function parseScore(value: unknown, label: string) {
  const score = Number(value);
  if (!Number.isInteger(score) || score < 0) {
    throw new HttpError(400, `${label} must be a whole number.`);
  }
  return score;
}
