export type Period = "daily" | "weekly" | "monthly" | "quarterly" | "yearly" | "all";
export type WinnerSide = "A" | "B";

export type PlayerRecord = {
  id: number;
  name: string;
  color: string;
  normalizedName?: string;
  createdAt?: string;
};

export type MatchRecord = {
  id: number;
  playedOn: string;
  teamAPlayer1Id: number;
  teamAPlayer2Id: number;
  teamBPlayer1Id: number;
  teamBPlayer2Id: number;
  teamAScore: number;
  teamBScore: number;
  winnerSide: WinnerSide;
  createdAt?: string;
  updatedAt?: string;
};

export type PlayerRanking = {
  rank: number;
  playerId: number;
  name: string;
  color: string;
  wins: number;
  losses: number;
  matches: number;
  pointsFor: number;
  pointsAgainst: number;
  differential: number;
  winRate: number;
  bestPartner: PartnerStat | null;
};

export type TeamRanking = {
  rank: number;
  pairKey: string;
  playerIds: [number, number];
  names: [string, string];
  colors: [string, string];
  wins: number;
  losses: number;
  matches: number;
  pointsFor: number;
  pointsAgainst: number;
  differential: number;
  winRate: number;
};

export type PartnerStat = {
  playerId: number;
  playerName: string;
  partnerId: number;
  partnerName: string;
  pairKey: string;
  winsTogether: number;
  matchesTogether: number;
  winRate: number;
};

export type PeriodWindow = {
  period: Period;
  label: string;
  startDate: string | null;
  endDate: string | null;
};

export type LeaderboardResult = {
  period: PeriodWindow;
  summary: {
    matches: number;
    totalPoints: number;
    players: number;
    teams: number;
  };
  playerRankings: PlayerRanking[];
  teamRankings: TeamRanking[];
  bestPartnerStats: PartnerStat[];
  recentMatches: EnrichedMatch[];
};

export type EnrichedMatch = MatchRecord & {
  teamAPlayers: [PlayerRecord, PlayerRecord];
  teamBPlayers: [PlayerRecord, PlayerRecord];
};

type MutableStats = {
  id: number;
  name: string;
  color: string;
  wins: number;
  losses: number;
  matches: number;
  pointsFor: number;
  pointsAgainst: number;
};

type MutableTeamStats = MutableStats & {
  pairKey: string;
  playerIds: [number, number];
  names: [string, string];
  colors: [string, string];
};

const PLAYER_COLORS = [
  "#00a884",
  "#2563eb",
  "#f97316",
  "#dc2626",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#65a30d",
  "#ca8a04",
  "#4f46e5",
];

export function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function colorForName(name: string) {
  const normalized = normalizeName(name);
  let hash = 0;
  for (const character of normalized) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return PLAYER_COLORS[hash % PLAYER_COLORS.length];
}

export function deriveWinner(teamAScore: number, teamBScore: number): WinnerSide {
  if (!Number.isInteger(teamAScore) || !Number.isInteger(teamBScore)) {
    throw new Error("Scores must be whole numbers.");
  }

  if (teamAScore < 0 || teamBScore < 0) {
    throw new Error("Scores cannot be negative.");
  }

  if (teamAScore === teamBScore) {
    throw new Error("A completed match cannot end in a tie.");
  }

  return teamAScore > teamBScore ? "A" : "B";
}

export function pairKey(playerAId: number, playerBId: number) {
  const sorted = [playerAId, playerBId].sort((left, right) => left - right);
  return `${sorted[0]}-${sorted[1]}`;
}

export function parsePeriod(value: string | null | undefined): Period {
  if (
    value === "daily" ||
    value === "weekly" ||
    value === "monthly" ||
    value === "quarterly" ||
    value === "yearly" ||
    value === "all"
  ) {
    return value;
  }

  return "weekly";
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function getPeriodWindow(period: Period, anchorDate: string): PeriodWindow {
  if (period === "all") {
    return {
      period,
      label: "All time",
      startDate: null,
      endDate: null,
    };
  }

  const date = parseIsoDate(anchorDate);
  if (period === "daily") {
    const iso = formatIsoDate(date);
    return {
      period,
      label: formatFriendlyDate(iso),
      startDate: iso,
      endDate: iso,
    };
  }

  if (period === "weekly") {
    const start = addDays(date, -((date.getUTCDay() + 6) % 7));
    const end = addDays(start, 6);
    return {
      period,
      label: `${formatFriendlyDate(formatIsoDate(start))} - ${formatFriendlyDate(formatIsoDate(end))}`,
      startDate: formatIsoDate(start),
      endDate: formatIsoDate(end),
    };
  }

  if (period === "monthly") {
    const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
    const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0));
    return {
      period,
      label: start.toLocaleString("en", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
      startDate: formatIsoDate(start),
      endDate: formatIsoDate(end),
    };
  }

  if (period === "quarterly") {
    const quarterStartMonth = Math.floor(date.getUTCMonth() / 3) * 3;
    const start = new Date(Date.UTC(date.getUTCFullYear(), quarterStartMonth, 1));
    const end = new Date(Date.UTC(date.getUTCFullYear(), quarterStartMonth + 3, 0));
    const quarter = quarterStartMonth / 3 + 1;
    return {
      period,
      label: `Q${quarter} ${date.getUTCFullYear()}`,
      startDate: formatIsoDate(start),
      endDate: formatIsoDate(end),
    };
  }

  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const end = new Date(Date.UTC(date.getUTCFullYear(), 11, 31));
  return {
    period,
    label: String(date.getUTCFullYear()),
    startDate: formatIsoDate(start),
    endDate: formatIsoDate(end),
  };
}

export function buildLeaderboards(
  players: PlayerRecord[],
  matches: MatchRecord[],
  period: Period,
  anchorDate = todayIso()
): LeaderboardResult {
  const periodWindow = getPeriodWindow(period, anchorDate);
  const playersById = new Map(players.map((player) => [player.id, player]));
  const filteredMatches = matches
    .filter((match) => isMatchInPeriod(match, periodWindow))
    .sort(sortMatches);
  const playerStats = new Map<number, MutableStats>();
  const teamStats = new Map<string, MutableTeamStats>();
  const partnerStats = new Map<string, PartnerStat>();

  for (const player of players) {
    playerStats.set(player.id, {
      id: player.id,
      name: player.name,
      color: player.color,
      wins: 0,
      losses: 0,
      matches: 0,
      pointsFor: 0,
      pointsAgainst: 0,
    });
  }

  for (const match of filteredMatches) {
    const teamAIds: [number, number] = [match.teamAPlayer1Id, match.teamAPlayer2Id];
    const teamBIds: [number, number] = [match.teamBPlayer1Id, match.teamBPlayer2Id];
    const teamAWon = match.winnerSide === "A";

    applyPlayerMatch(playerStats, playersById, teamAIds, teamAWon, match.teamAScore, match.teamBScore);
    applyPlayerMatch(playerStats, playersById, teamBIds, !teamAWon, match.teamBScore, match.teamAScore);
    applyTeamMatch(teamStats, playersById, teamAIds, teamAWon, match.teamAScore, match.teamBScore);
    applyTeamMatch(teamStats, playersById, teamBIds, !teamAWon, match.teamBScore, match.teamAScore);
    applyPartnerStats(partnerStats, playersById, teamAIds, teamAWon);
    applyPartnerStats(partnerStats, playersById, teamBIds, !teamAWon);
  }

  const bestPartnerStats = [...partnerStats.values()].sort(sortPartnerStats);
  const bestPartnerByPlayer = new Map<number, PartnerStat>();
  for (const stat of bestPartnerStats) {
    const current = bestPartnerByPlayer.get(stat.playerId);
    if (!current || sortPartnerStats(stat, current) < 0) {
      bestPartnerByPlayer.set(stat.playerId, stat);
    }
  }

  const playerRankings = [...playerStats.values()]
    .filter((stat) => stat.matches > 0)
    .sort(sortStats)
    .map((stat, index) => ({
      rank: index + 1,
      playerId: stat.id,
      name: stat.name,
      color: stat.color,
      wins: stat.wins,
      losses: stat.losses,
      matches: stat.matches,
      pointsFor: stat.pointsFor,
      pointsAgainst: stat.pointsAgainst,
      differential: stat.pointsFor - stat.pointsAgainst,
      winRate: toRate(stat.wins, stat.matches),
      bestPartner: bestPartnerByPlayer.get(stat.id) ?? null,
    }));

  const teamRankings = [...teamStats.values()]
    .filter((stat) => stat.matches > 0)
    .sort(sortStats)
    .map((stat, index) => ({
      rank: index + 1,
      pairKey: stat.pairKey,
      playerIds: stat.playerIds,
      names: stat.names,
      colors: stat.colors,
      wins: stat.wins,
      losses: stat.losses,
      matches: stat.matches,
      pointsFor: stat.pointsFor,
      pointsAgainst: stat.pointsAgainst,
      differential: stat.pointsFor - stat.pointsAgainst,
      winRate: toRate(stat.wins, stat.matches),
    }));

  const recentMatches = filteredMatches
    .map((match) => enrichMatch(match, playersById))
    .filter((match): match is EnrichedMatch => Boolean(match))
    .slice(0, 12);

  return {
    period: periodWindow,
    summary: {
      matches: filteredMatches.length,
      totalPoints: filteredMatches.reduce(
        (total, match) => total + match.teamAScore + match.teamBScore,
        0
      ),
      players: playerRankings.length,
      teams: teamRankings.length,
    },
    playerRankings,
    teamRankings,
    bestPartnerStats,
    recentMatches,
  };
}

function applyPlayerMatch(
  stats: Map<number, MutableStats>,
  playersById: Map<number, PlayerRecord>,
  playerIds: [number, number],
  won: boolean,
  pointsFor: number,
  pointsAgainst: number
) {
  for (const playerId of playerIds) {
    const stat = getPlayerStats(stats, playersById, playerId);
    stat.matches += 1;
    stat.wins += won ? 1 : 0;
    stat.losses += won ? 0 : 1;
    stat.pointsFor += pointsFor;
    stat.pointsAgainst += pointsAgainst;
  }
}

function applyTeamMatch(
  stats: Map<string, MutableTeamStats>,
  playersById: Map<number, PlayerRecord>,
  playerIds: [number, number],
  won: boolean,
  pointsFor: number,
  pointsAgainst: number
) {
  const key = pairKey(playerIds[0], playerIds[1]);
  const [firstId, secondId] = key.split("-").map(Number) as [number, number];
  let stat = stats.get(key);
  if (!stat) {
    const firstPlayer = getKnownPlayer(playersById, firstId);
    const secondPlayer = getKnownPlayer(playersById, secondId);
    stat = {
      id: firstId,
      pairKey: key,
      playerIds: [firstId, secondId],
      name: `${firstPlayer.name} + ${secondPlayer.name}`,
      names: [firstPlayer.name, secondPlayer.name],
      color: firstPlayer.color,
      colors: [firstPlayer.color, secondPlayer.color],
      wins: 0,
      losses: 0,
      matches: 0,
      pointsFor: 0,
      pointsAgainst: 0,
    };
    stats.set(key, stat);
  }

  stat.matches += 1;
  stat.wins += won ? 1 : 0;
  stat.losses += won ? 0 : 1;
  stat.pointsFor += pointsFor;
  stat.pointsAgainst += pointsAgainst;
}

function applyPartnerStats(
  stats: Map<string, PartnerStat>,
  playersById: Map<number, PlayerRecord>,
  playerIds: [number, number],
  won: boolean
) {
  const [firstId, secondId] = playerIds;
  upsertPartnerStat(stats, playersById, firstId, secondId, won);
  upsertPartnerStat(stats, playersById, secondId, firstId, won);
}

function upsertPartnerStat(
  stats: Map<string, PartnerStat>,
  playersById: Map<number, PlayerRecord>,
  playerId: number,
  partnerId: number,
  won: boolean
) {
  const key = `${playerId}:${partnerId}`;
  const player = getKnownPlayer(playersById, playerId);
  const partner = getKnownPlayer(playersById, partnerId);
  const current =
    stats.get(key) ??
    {
      playerId,
      playerName: player.name,
      partnerId,
      partnerName: partner.name,
      pairKey: pairKey(playerId, partnerId),
      winsTogether: 0,
      matchesTogether: 0,
      winRate: 0,
    };

  current.matchesTogether += 1;
  current.winsTogether += won ? 1 : 0;
  current.winRate = toRate(current.winsTogether, current.matchesTogether);
  stats.set(key, current);
}

function getPlayerStats(
  stats: Map<number, MutableStats>,
  playersById: Map<number, PlayerRecord>,
  playerId: number
) {
  let stat = stats.get(playerId);
  if (!stat) {
    const player = getKnownPlayer(playersById, playerId);
    stat = {
      id: player.id,
      name: player.name,
      color: player.color,
      wins: 0,
      losses: 0,
      matches: 0,
      pointsFor: 0,
      pointsAgainst: 0,
    };
    stats.set(playerId, stat);
  }
  return stat;
}

function getKnownPlayer(playersById: Map<number, PlayerRecord>, playerId: number) {
  const player = playersById.get(playerId);
  if (!player) {
    throw new Error(`Unknown player id ${playerId}.`);
  }
  return player;
}

function enrichMatch(
  match: MatchRecord,
  playersById: Map<number, PlayerRecord>
): EnrichedMatch | null {
  const teamAPlayer1 = playersById.get(match.teamAPlayer1Id);
  const teamAPlayer2 = playersById.get(match.teamAPlayer2Id);
  const teamBPlayer1 = playersById.get(match.teamBPlayer1Id);
  const teamBPlayer2 = playersById.get(match.teamBPlayer2Id);

  if (!teamAPlayer1 || !teamAPlayer2 || !teamBPlayer1 || !teamBPlayer2) {
    return null;
  }

  return {
    ...match,
    teamAPlayers: [teamAPlayer1, teamAPlayer2],
    teamBPlayers: [teamBPlayer1, teamBPlayer2],
  };
}

function sortStats(left: MutableStats, right: MutableStats) {
  const leftDifferential = left.pointsFor - left.pointsAgainst;
  const rightDifferential = right.pointsFor - right.pointsAgainst;

  return (
    right.wins - left.wins ||
    toRate(right.wins, right.matches) - toRate(left.wins, left.matches) ||
    rightDifferential - leftDifferential ||
    left.name.localeCompare(right.name)
  );
}

function sortPartnerStats(left: PartnerStat, right: PartnerStat) {
  return (
    right.winsTogether - left.winsTogether ||
    right.winRate - left.winRate ||
    right.matchesTogether - left.matchesTogether ||
    left.partnerName.localeCompare(right.partnerName) ||
    left.playerName.localeCompare(right.playerName)
  );
}

function sortMatches(left: MatchRecord, right: MatchRecord) {
  return (
    right.playedOn.localeCompare(left.playedOn) ||
    (right.createdAt ?? "").localeCompare(left.createdAt ?? "") ||
    right.id - left.id
  );
}

function isMatchInPeriod(match: MatchRecord, period: PeriodWindow) {
  if (!period.startDate || !period.endDate) {
    return true;
  }
  return match.playedOn >= period.startDate && match.playedOn <= period.endDate;
}

function parseIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return parseIsoDate(todayIso());
  }
  return new Date(`${value}T12:00:00.000Z`);
}

function formatIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function formatFriendlyDate(value: string) {
  return parseIsoDate(value).toLocaleString("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(date.getUTCDate() + days);
  return next;
}

function toRate(wins: number, matches: number) {
  return matches === 0 ? 0 : Number((wins / matches).toFixed(4));
}
