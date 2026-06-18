import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildLeaderboards,
  deriveWinner,
  getPeriodWindow,
  pairKey,
  type MatchRecord,
  type PlayerRecord,
} from "../lib/scoreboard";

const players: PlayerRecord[] = [
  { id: 1, name: "Aarav", color: "#00a884" },
  { id: 2, name: "Diya", color: "#2563eb" },
  { id: 3, name: "Kabir", color: "#f97316" },
  { id: 4, name: "Mira", color: "#dc2626" },
  { id: 5, name: "Nikhil", color: "#7c3aed" },
  { id: 6, name: "Tara", color: "#0891b2" },
];

const matches: MatchRecord[] = [
  {
    id: 1,
    playedOn: "2026-06-15",
    teamAPlayer1Id: 1,
    teamAPlayer2Id: 2,
    teamBPlayer1Id: 3,
    teamBPlayer2Id: 4,
    teamAScore: 21,
    teamBScore: 17,
    winnerSide: "A",
    createdAt: "2026-06-15T07:00:00Z",
  },
  {
    id: 2,
    playedOn: "2026-06-16",
    teamAPlayer1Id: 2,
    teamAPlayer2Id: 1,
    teamBPlayer1Id: 5,
    teamBPlayer2Id: 6,
    teamAScore: 18,
    teamBScore: 21,
    winnerSide: "B",
    createdAt: "2026-06-16T07:00:00Z",
  },
  {
    id: 3,
    playedOn: "2026-06-16",
    teamAPlayer1Id: 3,
    teamAPlayer2Id: 5,
    teamBPlayer1Id: 4,
    teamBPlayer2Id: 6,
    teamAScore: 21,
    teamBScore: 10,
    winnerSide: "A",
    createdAt: "2026-06-16T08:00:00Z",
  },
  {
    id: 4,
    playedOn: "2026-07-01",
    teamAPlayer1Id: 1,
    teamAPlayer2Id: 3,
    teamBPlayer1Id: 2,
    teamBPlayer2Id: 4,
    teamAScore: 12,
    teamBScore: 21,
    winnerSide: "B",
    createdAt: "2026-07-01T07:00:00Z",
  },
];

describe("scoreboard rules", () => {
  it("derives a winner and rejects tied matches", () => {
    assert.equal(deriveWinner(21, 19), "A");
    assert.equal(deriveWinner(17, 21), "B");
    assert.throws(() => deriveWinner(20, 20), /tie/);
  });

  it("normalizes doubles pairs regardless of player order", () => {
    assert.equal(pairKey(8, 2), "2-8");
    assert.equal(pairKey(2, 8), "2-8");
  });

  it("groups weekly periods from Monday through Sunday", () => {
    assert.deepEqual(getPeriodWindow("weekly", "2026-06-18"), {
      period: "weekly",
      label: "Jun 15, 2026 - Jun 21, 2026",
      startDate: "2026-06-15",
      endDate: "2026-06-21",
    });
  });

  it("computes daily player and team championships", () => {
    const result = buildLeaderboards(players, matches, "daily", "2026-06-16");

    assert.equal(result.summary.matches, 2);
    assert.equal(result.playerRankings[0].name, "Nikhil");
    assert.equal(result.playerRankings[0].wins, 2);
    assert.equal(result.teamRankings[0].pairKey, "3-5");
    assert.equal(result.teamRankings[0].wins, 1);
    assert.equal(result.teamRankings[1].pairKey, "5-6");
  });

  it("uses wins, win rate, differential, then name as tie breakers", () => {
    const result = buildLeaderboards(players, matches, "weekly", "2026-06-18");

    assert.equal(result.playerRankings[0].name, "Nikhil");
    assert.equal(result.playerRankings[0].wins, 2);
    assert.equal(result.playerRankings[1].name, "Kabir");
    assert.equal(result.playerRankings[1].differential, 7);
    assert.equal(result.playerRankings[2].name, "Aarav");
  });

  it("tracks the best winning partner for each player", () => {
    const result = buildLeaderboards(players, matches, "weekly", "2026-06-18");
    const nikhil = result.playerRankings.find((player) => player.name === "Nikhil");

    assert.equal(nikhil?.bestPartner?.partnerName, "Kabir");
    assert.equal(nikhil?.bestPartner?.winsTogether, 1);
  });

  it("keeps monthly and quarterly windows separate", () => {
    const june = buildLeaderboards(players, matches, "monthly", "2026-06-18");
    const q3 = buildLeaderboards(players, matches, "quarterly", "2026-07-05");

    assert.equal(june.summary.matches, 3);
    assert.equal(q3.summary.matches, 1);
  });
});
