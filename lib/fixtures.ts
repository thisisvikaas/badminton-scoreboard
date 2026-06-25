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
