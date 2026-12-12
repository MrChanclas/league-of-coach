import { buildBracket, nextSlot, seedOrder, seriesWinner } from './bracket';

const teams = (n: number) => Array.from({ length: n }, (_, i) => `t${i + 1}`);

describe('seedOrder', () => {
  it('pairs the top seed with the last one', () => {
    expect(seedOrder(4)).toEqual([1, 4, 2, 3]);
    expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });
});

describe('nextSlot', () => {
  it('sends even positions to side A and odd ones to side B', () => {
    expect(nextSlot(1, 0)).toEqual({ round: 2, position: 0, side: 'teamAId' });
    expect(nextSlot(1, 3)).toEqual({ round: 2, position: 1, side: 'teamBId' });
  });
});

describe('buildBracket', () => {
  it('builds every round for a full bracket', () => {
    const matches = buildBracket(teams(8));
    expect(matches.filter((m) => m.round === 1)).toHaveLength(4);
    expect(matches.filter((m) => m.round === 2)).toHaveLength(2);
    expect(matches.filter((m) => m.round === 3)).toHaveLength(1);
    expect(matches.every((m) => m.winnerId === null)).toBe(true);
  });

  it('gives byes to the top seeds and moves them to round 2', () => {
    const matches = buildBracket(teams(5));
    const firstRound = matches.filter((m) => m.round === 1);

    // Seeds 6-8 don't exist: seeds 1-3 go straight through.
    expect(firstRound.filter((m) => m.winnerId !== null)).toHaveLength(3);
    expect(firstRound.some((m) => !m.teamAId && !m.teamBId)).toBe(false);

    const secondRound = matches.filter((m) => m.round === 2);
    const placed = secondRound.flatMap((m) => [m.teamAId, m.teamBId]);
    expect(placed).toEqual(expect.arrayContaining(['t1', 't2', 't3']));
  });

  it('plays a two-team bracket as a single final', () => {
    expect(buildBracket(teams(2))).toEqual([
      { round: 1, position: 0, teamAId: 't1', teamBId: 't2', winnerId: null },
    ]);
  });

  it('refuses fewer than two teams', () => {
    expect(() => buildBracket(teams(1))).toThrow();
  });
});

describe('seriesWinner', () => {
  it('reads the winner of a finished series', () => {
    expect(seriesWinner(1, 1, 0)).toBe('A');
    expect(seriesWinner(3, 1, 2)).toBe('B');
    expect(seriesWinner(5, 3, 0)).toBe('A');
  });

  it('rejects scores that do not finish the series', () => {
    expect(seriesWinner(3, 1, 1)).toBeNull();
    expect(seriesWinner(3, 2, 2)).toBeNull();
    expect(seriesWinner(3, 3, 0)).toBeNull();
    expect(seriesWinner(1, 0, 0)).toBeNull();
  });
});
