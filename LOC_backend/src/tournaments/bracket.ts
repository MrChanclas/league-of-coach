export type BracketMatch = {
  round: number;
  position: number;
  teamAId: string | null;
  teamBId: string | null;
  winnerId: string | null;
};

/**
 * Standard seed order for a bracket of `size` slots, so seed 1 meets the
 * last seed and the top two can only meet in the final:
 * 4 → [1, 4, 2, 3]; 8 → [1, 8, 4, 5, 2, 7, 3, 6].
 */
export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const next = order.length * 2 + 1;
    order = order.flatMap((seed) => [seed, next - seed]);
  }
  return order;
}

/** Where the winner of a match plays next. */
export function nextSlot(round: number, position: number) {
  return {
    round: round + 1,
    position: Math.floor(position / 2),
    side: position % 2 === 0 ? ('teamAId' as const) : ('teamBId' as const),
  };
}

/**
 * Every match of a single-elimination bracket for these teams, given in
 * seed order. Missing seeds are byes: they fall on the top seeds, never two
 * in one match, and are already resolved into round 2.
 */
export function buildBracket(teamIds: string[]): BracketMatch[] {
  if (teamIds.length < 2) {
    throw new Error('A bracket needs at least two teams.');
  }
  const size = 2 ** Math.ceil(Math.log2(teamIds.length));
  const rounds = Math.log2(size);

  const matches: BracketMatch[] = [];
  for (let round = 1; round <= rounds; round++) {
    for (let position = 0; position < size / 2 ** round; position++) {
      matches.push({
        round,
        position,
        teamAId: null,
        teamBId: null,
        winnerId: null,
      });
    }
  }
  const find = (round: number, position: number) =>
    matches.find((m) => m.round === round && m.position === position)!;

  const order = seedOrder(size);
  for (let position = 0; position < size / 2; position++) {
    const match = find(1, position);
    match.teamAId = teamIds[order[position * 2] - 1] ?? null;
    match.teamBId = teamIds[order[position * 2 + 1] - 1] ?? null;

    const alone = match.teamBId === null ? match.teamAId : null;
    if (alone && rounds > 1) {
      match.winnerId = alone;
      const next = nextSlot(1, position);
      find(next.round, next.position)[next.side] = alone;
    }
  }
  return matches;
}

/**
 * Which side won a best-of-N series, or null if the score can't end one:
 * the winner has exactly the wins needed and the loser fewer.
 */
export function seriesWinner(bestOf: number, scoreA: number, scoreB: number) {
  const needed = Math.ceil(bestOf / 2);
  if (Math.max(scoreA, scoreB) !== needed) return null;
  if (Math.min(scoreA, scoreB) >= needed || scoreA < 0 || scoreB < 0) {
    return null;
  }
  return scoreA > scoreB ? 'A' : 'B';
}
