export type FixtureGame = {
  teamA: [string, string];
  teamB: [string, string];
  resting: string[];
};

const BYE = "__BYE__";

export function generateDoublesRotation(players: string[]): FixtureGame[] {
  const slots = [...players];
  if (slots.length % 2 === 1) {
    slots.push(BYE);
  }

  const m = slots.length;
  const games: FixtureGame[] = [];

  for (let round = 0; round < m - 1; round++) {
    const pairs: [string, string][] = [];

    for (let i = 0; i < m / 2; i++) {
      const a = slots[i];
      const b = slots[m - 1 - i];
      if (a === BYE || b === BYE) {
        continue;
      }
      pairs.push([a, b]);
    }

    for (let i = 0; i + 1 < pairs.length; i += 2) {
      const teamA = pairs[i];
      const teamB = pairs[i + 1];
      const playing = new Set([...teamA, ...teamB]);
      const resting = players.filter((p) => !playing.has(p));
      games.push({ teamA, teamB, resting });
    }

    // Circle method rotation: keep slot 0 fixed, rotate the rest.
    const fixed = slots[0];
    const rest = slots.slice(1);
    rest.unshift(rest.pop()!);
    slots.splice(0, slots.length, fixed, ...rest);
  }

  return games;
}

export type FixtureDay = {
  day: number;
  games: FixtureGame[];
};

// A week of play: `days` days, each a full everyone-partners-everyone rotation
// (5 games for 5 players). Variety across days comes from rotating — and, past
// one full cycle of offsets, reversing — the player order before each day's
// rotation, so oppositions and who-rests differ day to day while every pair
// still partners exactly once on each day.
export function generateWeeklyFixtures(
  players: string[],
  days = 6
): FixtureDay[] {
  const n = players.length;
  const week: FixtureDay[] = [];
  for (let d = 0; d < days; d++) {
    const offset = n ? d % n : 0;
    let order = [...players.slice(offset), ...players.slice(0, offset)];
    if (n && Math.floor(d / n) % 2 === 1) {
      order = order.reverse();
    }
    week.push({ day: d + 1, games: generateDoublesRotation(order) });
  }
  return week;
}
