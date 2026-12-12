import type { PrismaService } from '../prisma/prisma.service';
import { BracketService } from './bracket.service';
import type { TournamentsService } from './tournaments.service';

const match = {
  id: 'm1',
  tournamentId: 't1',
  round: 1,
  position: 1,
  teamAId: 'a',
  teamBId: 'b',
  tournament: { creatorId: 'creator', bestOf: 1, finalBestOf: 3 },
};

function setup(next: unknown) {
  const prisma = {
    tournamentMatch: {
      findUnique: jest
        .fn()
        .mockResolvedValueOnce(match)
        .mockResolvedValueOnce(next),
      update: jest.fn((args: unknown) => args),
    },
    tournament: { update: jest.fn((args: unknown) => args) },
    $transaction: jest.fn().mockResolvedValue([]),
  };
  const service = new BracketService(
    prisma as unknown as PrismaService,
    {} as TournamentsService,
  );
  return { prisma, service };
}

describe('BracketService.recordResult', () => {
  it('moves the winner to the right side of the next match', async () => {
    const { prisma, service } = setup({ id: 'm2', winnerId: null });

    await service.recordResult('m1', 'creator', { scoreA: 0, scoreB: 1 });

    expect(prisma.tournamentMatch.update).toHaveBeenCalledWith({
      where: { id: 'm1' },
      data: { winnerId: 'b', scoreA: 0, scoreB: 1 },
    });
    // Position 1 feeds side B of the next match.
    expect(prisma.tournamentMatch.update).toHaveBeenCalledWith({
      where: { id: 'm2' },
      data: { teamBId: 'b' },
    });
  });

  it('finishes the tournament on the final', async () => {
    const { prisma, service } = setup(null);

    await service.recordResult('m1', 'creator', { scoreA: 2, scoreB: 1 });

    expect(prisma.tournament.update).toHaveBeenCalledWith({
      where: { id: 't1' },
      data: { status: 'finished' },
    });
  });

  it("won't change a result the next match already built on", async () => {
    const { service } = setup({ id: 'm2', winnerId: 'c' });

    await expect(
      service.recordResult('m1', 'creator', { scoreA: 1, scoreB: 0 }),
    ).rejects.toThrow('corrige esa primero');
  });

  it('plays the final with its own series length', async () => {
    const { service } = setup(null);

    // The final is best of 3 here: 1-0 doesn't end it.
    await expect(
      service.recordResult('m1', 'creator', { scoreA: 1, scoreB: 0 }),
    ).rejects.toThrow('al mejor de 3');
  });

  it("refuses someone who doesn't own the tournament", async () => {
    const { service } = setup(null);

    await expect(
      service.recordResult('m1', 'other', { scoreA: 1, scoreB: 0 }),
    ).rejects.toThrow('no es tuyo');
  });
});
