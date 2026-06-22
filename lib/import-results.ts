import { HttpError } from "./http";
import { deriveWinner, normalizeName, type WinnerSide } from "./scoreboard";

export type ImportMatchInput = {
  playedOn: string;
  teamA: [string, string];
  teamB: [string, string];
  winner: WinnerSide;
  teamAScore: number;
  teamBScore: number;
};

export type ImportMatchPayload = {
  playedOn?: string;
  teamA?: unknown;
  teamB?: unknown;
  winner?: unknown;
  teamAScore?: unknown;
  teamBScore?: unknown;
};

type Matchup = {
  teamA: [string, string];
  teamB: [string, string];
  outcomeText: string;
};

type Outcome = {
  winner: WinnerSide;
  count: number;
  highScore: number;
  lowScore: number;
};

const NUMBER_WORDS = new Map([
  ["one", 1],
  ["two", 2],
  ["three", 3],
  ["four", 4],
  ["five", 5],
  ["six", 6],
  ["seven", 7],
  ["eight", 8],
  ["nine", 9],
  ["ten", 10],
]);

export function parseImportText(text: string, fallbackDate: string): ImportMatchInput[] {
  const playedOn = parseDate(fallbackDate);
  const chunks = splitTextMatches(text);
  const matches = chunks.flatMap((chunk, index) => parseTextChunk(chunk, playedOn, index + 1));

  if (!matches.length) {
    throw new HttpError(400, "Could not find any matches to import.");
  }

  return matches;
}

export function parseImportMatchPayload(
  match: ImportMatchPayload,
  fallbackDate: string
): ImportMatchInput {
  const playedOn = parseDate(match.playedOn ?? fallbackDate);
  const teamA = parseTeam(match.teamA, "Team A");
  const teamB = parseTeam(match.teamB, "Team B");
  ensureDistinctPlayers(teamA, teamB);
  const winner = parseWinner(match.winner, teamA, teamB);
  const hasTeamAScore = match.teamAScore !== undefined && match.teamAScore !== null;
  const hasTeamBScore = match.teamBScore !== undefined && match.teamBScore !== null;
  const teamAScore = hasTeamAScore
    ? parseScore(match.teamAScore, "Team A score")
    : winner === "A"
      ? 1
      : 0;
  const teamBScore = hasTeamBScore
    ? parseScore(match.teamBScore, "Team B score")
    : winner === "B"
      ? 1
      : 0;

  if (deriveWinner(teamAScore, teamBScore) !== winner) {
    throw new HttpError(400, "Winner does not match the supplied scores.");
  }

  return {
    playedOn,
    teamA,
    teamB,
    winner,
    teamAScore,
    teamBScore,
  };
}

function parseTextChunk(rawChunk: string, playedOn: string, number: number) {
  const matchup = parseMatchup(rawChunk, number);
  const outcomes = parseOutcomes(matchup.outcomeText, matchup.teamA, matchup.teamB, number);

  return outcomes.flatMap((outcome) =>
    Array.from({ length: outcome.count }, () =>
      buildMatch({
        playedOn,
        teamA: matchup.teamA,
        teamB: matchup.teamB,
        winner: outcome.winner,
        highScore: outcome.highScore,
        lowScore: outcome.lowScore,
      })
    )
  );
}

function parseMatchup(rawChunk: string, number: number): Matchup {
  const chunk = stripMatchPrefix(rawChunk);
  const parts = chunk.split(/\b(?:vs\.?|versus|v)\b/i);

  if (parts.length < 2) {
    const beatMatch = chunk.match(
      /^(.+?)\s+(?:beat|beats|defeated|defeats)\s+(.+?)\s+(\d{1,3})\s*[-:]\s*(\d{1,3})$/i
    );

    if (!beatMatch) {
      throw new HttpError(400, numbered(number, "Use Team A vs Team B or Team A beat Team B."));
    }

    const teamA = parseTeam(beatMatch[1], "Winner");
    const teamB = parseTeam(beatMatch[2], "Opponent");
    ensureDistinctPlayers(teamA, teamB);

    return {
      teamA,
      teamB,
      outcomeText: `${teamA.join(" and ")} won ${beatMatch[3]}-${beatMatch[4]}`,
    };
  }

  const teamA = parseTeam(parts[0], "Team A");
  const rightSide = parts.slice(1).join(" vs ");
  const teamBResult = parseLeadingTeam(rightSide, number);
  ensureDistinctPlayers(teamA, teamBResult.team);

  return {
    teamA,
    teamB: teamBResult.team,
    outcomeText: teamBResult.rest || chunk,
  };
}

function parseLeadingTeam(rawValue: string, number: number) {
  const candidates = leadingTeamCandidates(rawValue);

  for (const candidate of candidates) {
    try {
      const team = parseTeam(candidate.teamText, "Team B");
      return {
        team,
        rest: candidate.rest.trim(),
      };
    } catch {
      // Keep trying narrower candidate boundaries.
    }
  }

  throw new HttpError(400, numbered(number, "Team B must resolve to exactly two players."));
}

function leadingTeamCandidates(rawValue: string) {
  const value = rawValue.trim();
  const candidates: Array<{ teamText: string; rest: string }> = [];
  const boundaryPatterns = [/[.;\n]/g, /,/g, /\b(?:won|wins|winner|winners|beat|beats|defeated|defeats)\b/gi];

  for (const pattern of boundaryPatterns) {
    for (const match of value.matchAll(pattern)) {
      const index = match.index ?? -1;
      if (index > 0) {
        candidates.push({
          teamText: value.slice(0, index),
          rest: value.slice(index).replace(/^[,.;\s]+/, ""),
        });
      }
    }
  }

  candidates.push({ teamText: value, rest: "" });
  return candidates;
}

function parseOutcomes(
  outcomeText: string,
  teamA: [string, string],
  teamB: [string, string],
  number: number
): Outcome[] {
  const outcomes: Outcome[] = [];
  const passivePattern =
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(?:matches?|games?)\s+were\s+won\s+by\s+(.+?)\s+by\s+(\d{1,3})\s*[-:]\s*(\d{1,3})/gi;

  for (const match of outcomeText.matchAll(passivePattern)) {
    outcomes.push(
      buildOutcome({
        winnerText: match[2],
        countText: match[1],
        leftScore: match[3],
        rightScore: match[4],
        teamA,
        teamB,
        number,
      })
    );
  }

  const phrases = outcomeText
    .split(/[.;\n]+/)
    .map((phrase) => phrase.trim().replace(/^and\s+/i, ""))
    .filter(Boolean);

  for (const phrase of phrases) {
    const activeMatch = phrase.match(
      /^(.+?)\s+(?:won|wins)\s+(?:(one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(?:matches?|games?)\s+)?(?:by\s+)?(\d{1,3})\s*[-:]\s*(\d{1,3})$/i
    );
    const beatMatch = phrase.match(
      /^(.+?)\s+(?:beat|beats|defeated|defeats)\s+(.+?)\s+(\d{1,3})\s*[-:]\s*(\d{1,3})$/i
    );

    if (activeMatch) {
      outcomes.push(
        buildOutcome({
          winnerText: activeMatch[1],
          countText: activeMatch[2] ?? "1",
          leftScore: activeMatch[3],
          rightScore: activeMatch[4],
          teamA,
          teamB,
          number,
        })
      );
    } else if (beatMatch) {
      outcomes.push(
        buildOutcome({
          winnerText: beatMatch[1],
          countText: "1",
          leftScore: beatMatch[3],
          rightScore: beatMatch[4],
          teamA,
          teamB,
          number,
        })
      );
    }
  }

  if (!outcomes.length) {
    throw new HttpError(400, numbered(number, "Include who won and the score."));
  }

  return outcomes;
}

function buildOutcome({
  winnerText,
  countText,
  leftScore,
  rightScore,
  teamA,
  teamB,
  number,
}: {
  winnerText: string;
  countText: string;
  leftScore: string;
  rightScore: string;
  teamA: [string, string];
  teamB: [string, string];
  number: number;
}): Outcome {
  const count = parseCount(countText, number);
  const left = parseScore(leftScore, "Left score");
  const right = parseScore(rightScore, "Right score");

  if (left === right) {
    throw new HttpError(400, numbered(number, "A completed badminton result cannot be tied."));
  }

  return {
    winner: parseWinner(winnerText, teamA, teamB),
    count,
    highScore: Math.max(left, right),
    lowScore: Math.min(left, right),
  };
}

function buildMatch({
  playedOn,
  teamA,
  teamB,
  winner,
  highScore,
  lowScore,
}: {
  playedOn: string;
  teamA: [string, string];
  teamB: [string, string];
  winner: WinnerSide;
  highScore: number;
  lowScore: number;
}): ImportMatchInput {
  return {
    playedOn,
    teamA,
    teamB,
    winner,
    teamAScore: winner === "A" ? highScore : lowScore,
    teamBScore: winner === "B" ? highScore : lowScore,
  };
}

function parseTeam(value: unknown, label: string): [string, string] {
  if (Array.isArray(value)) {
    if (value.length !== 2) {
      throw new HttpError(400, `${label} must contain exactly two player names.`);
    }

    const names = value.map((name) => cleanName(String(name ?? "")));
    return names as [string, string];
  }

  const cleaned = cleanTeamText(String(value ?? ""));
  const names = cleaned
    .split(/\s+(?:and|with)\s+|[+&/,]|(?:\s+-\s+)/i)
    .map((name) => cleanName(name))
    .filter(Boolean);

  if (names.length !== 2) {
    throw new HttpError(400, `${label} must contain exactly two player names.`);
  }

  return names as [string, string];
}

function parseWinner(
  value: unknown,
  teamA: [string, string],
  teamB: [string, string]
): WinnerSide {
  if (value === "A" || /^team\s*a$/i.test(String(value))) {
    return "A";
  }

  if (value === "B" || /^team\s*b$/i.test(String(value))) {
    return "B";
  }

  const winnerNames = parseTeam(value, "Winner");
  const winnerKey = teamKey(winnerNames);

  if (winnerKey === teamKey(teamA)) {
    return "A";
  }

  if (winnerKey === teamKey(teamB)) {
    return "B";
  }

  throw new HttpError(400, `Winner "${String(value)}" does not match either team.`);
}

function splitTextMatches(input: string) {
  return input
    .replace(/\r/g, "\n")
    .split(/\n{2,}|(?=(?:^|\n|\s)(?:match\s*\d+|first(?:\s+match)?|second(?:\s+match)?|third(?:\s+match)?|fourth(?:\s+match)?|fifth(?:\s+match)?|\d+(?:st|nd|rd|th))[\s:.-]+)/i)
    .map((chunk) => chunk.trim())
    .filter((chunk) => /\b(vs\.?|versus|v|beat|beats|defeated|defeats)\b/i.test(chunk));
}

function stripMatchPrefix(value: string) {
  return value
    .trim()
    .replace(
      /^(?:match\s*\d+|first(?:\s+match)?|second(?:\s+match)?|third(?:\s+match)?|fourth(?:\s+match)?|fifth(?:\s+match)?|\d+(?:st|nd|rd|th))[\s:.-]+/i,
      ""
    )
    .trim();
}

function cleanTeamText(value: string) {
  return value
    .replace(/\([^)]*\)/g, " ")
    .replace(/^.*\bbetween\s+/i, "")
    .replace(/\bteam\s*[ab]\s*[:=-]\s*/gi, "")
    .replace(/\d{1,3}\s*[-:]\s*\d{1,3}/g, " ")
    .replace(
      /\b(?:won|wins|winner|winners|beat|beats|defeated|defeats|lost|loses|score|matches?|games?|played|were|by)\b/gi,
      " "
    )
    .replace(/[:;.]+$/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanName(value: string) {
  const name = value.trim().replace(/\s+/g, " ");

  if (name.length < 2) {
    throw new HttpError(400, "Player names must be at least 2 characters.");
  }

  return name;
}

function ensureDistinctPlayers(teamA: [string, string], teamB: [string, string]) {
  const allNames = [...teamA, ...teamB].map(normalizeName);

  if (new Set(allNames).size !== 4) {
    throw new HttpError(400, "Each imported match needs four distinct players.");
  }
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

function parseCount(value: string, number: number) {
  const normalized = value.toLowerCase();
  const count = NUMBER_WORDS.get(normalized) ?? Number(normalized);

  if (!Number.isInteger(count) || count < 1 || count > 50) {
    throw new HttpError(400, numbered(number, "Match count must be between 1 and 50."));
  }

  return count;
}

function teamKey(names: string[]) {
  return names.map(normalizeName).sort().join("|");
}

function numbered(number: number, message: string) {
  return `Match ${number}: ${message}`;
}
