import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateDoublesRotation } from "../lib/fixtures";

const players = ["Vikas", "Darsh", "Lalit", "Ritik", "Kavish"];

const partnershipKey = (a: string, b: string) => [a, b].sort().join("|");

describe("generateDoublesRotation (5 players)", () => {
  const games = generateDoublesRotation(players);

  it("produces exactly 5 games", () => {
    assert.equal(games.length, 5);
  });

  it("each game has two valid teams, four distinct players, and one rester", () => {
    for (const game of games) {
      assert.equal(game.teamA.length, 2);
      assert.equal(game.teamB.length, 2);
      assert.equal(game.resting.length, 1);

      const playing = [...game.teamA, ...game.teamB];
      assert.equal(new Set(playing).size, 4);

      const expectedRester = players.filter((p) => !playing.includes(p));
      assert.deepEqual(game.resting, expectedRester);
    }
  });

  it("covers all 10 unordered partnerships exactly once", () => {
    const counts = new Map<string, number>();
    for (const game of games) {
      for (const team of [game.teamA, game.teamB]) {
        const key = partnershipKey(team[0], team[1]);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }

    assert.equal(counts.size, 10);
    for (const count of counts.values()) {
      assert.equal(count, 1);
    }
  });

  it("rests each player exactly once", () => {
    const restCounts = new Map<string, number>();
    for (const game of games) {
      for (const rester of game.resting) {
        restCounts.set(rester, (restCounts.get(rester) ?? 0) + 1);
      }
    }

    for (const player of players) {
      assert.equal(restCounts.get(player), 1);
    }
  });
});
