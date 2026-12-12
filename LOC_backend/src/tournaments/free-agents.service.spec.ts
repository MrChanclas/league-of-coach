import type { PrismaService } from '../prisma/prisma.service';
import { FreeAgentsService } from './free-agents.service';
import type { TournamentEntryService } from './tournament-entry.service';
import type { TournamentsService } from './tournaments.service';

const agent = (n: number) => ({
  id: `fa${n}`,
  userId: `u${n}`,
  accountId: `acc${n}`,
});

function setup() {
  const prisma = {
    tournamentFreeAgent: {
      findMany: jest.fn(),
      deleteMany: jest.fn().mockReturnValue('drop'),
    },
    tournamentTeam: {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn((args: unknown) => args),
      findUnique: jest.fn(),
    },
    tournamentTeamMember: { createMany: jest.fn().mockReturnValue('add') },
    $transaction: jest.fn().mockResolvedValue([{ id: 'team1' }]),
  };
  const tournaments = {
    getOwnedOrThrow: jest
      .fn()
      .mockResolvedValue({ id: 't1', status: 'open', maxTeams: 8 }),
  };
  const service = new FreeAgentsService(
    prisma as unknown as PrismaService,
    {} as TournamentEntryService,
    tournaments as unknown as TournamentsService,
  );
  return { prisma, service };
}

describe('FreeAgentsService.formTeam', () => {
  it('builds an approved team out of five free agents, led by the chosen captain', async () => {
    const { prisma, service } = setup();
    const agents = [1, 2, 3, 4, 5].map(agent);
    prisma.tournamentFreeAgent.findMany.mockResolvedValue(agents);

    await service.formTeam('t1', 'creator', {
      name: 'Los Libres',
      captainId: 'fa3',
      freeAgentIds: agents.map((a) => a.id),
    });

    const [[create]] = prisma.tournamentTeam.create.mock.calls as [
      [{ data: { captainId: string; status: string } }],
    ];
    expect(create.data).toMatchObject({ captainId: 'u3', status: 'approved' });
    expect(prisma.tournamentFreeAgent.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['fa1', 'fa2', 'fa3', 'fa4', 'fa5'] } },
    });
  });

  it('refuses players who are no longer free', async () => {
    const { prisma, service } = setup();
    prisma.tournamentFreeAgent.findMany.mockResolvedValue([agent(1)]);

    await expect(
      service.formTeam('t1', 'creator', {
        name: 'Los Libres',
        captainId: 'fa1',
        freeAgentIds: ['fa1', 'fa2'],
      }),
    ).rejects.toThrow('ya no está disponible');
  });
});

describe('FreeAgentsService.addToTeam', () => {
  it("won't go past the team's six players", async () => {
    const { prisma, service } = setup();
    prisma.tournamentTeam.findUnique.mockResolvedValue({
      id: 'team1',
      tournamentId: 't1',
      status: 'approved',
      tournament: { creatorId: 'creator', status: 'open' },
      _count: { members: 5 },
    });

    await expect(
      service.addToTeam('team1', 'creator', ['fa1', 'fa2']),
    ).rejects.toThrow('Al equipo le queda 1 cupo.');
  });
});
