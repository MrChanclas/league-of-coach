import type { ModerationService } from '../moderation/moderation.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { EntryRefreshService } from './anti-smurf/entry-refresh.service';
import { EligibilityService } from './eligibility/eligibility.service';
import { RankCapRule } from './eligibility/rank-cap.rule';
import { TeamsService } from './teams.service';
import { TournamentEntryService } from './tournament-entry.service';

const future = new Date(Date.now() + 86_400_000);
const tournament = {
  id: 't1',
  slug: 'copa',
  server: 'LAS',
  status: 'open',
  registrationClosesAt: future,
  creatorId: 'creator',
  maxTeams: 16,
  entryMode: 'open',
  rankCap: null as string | null,
};

const account = (overrides: Record<string, unknown> = {}) => ({
  id: 'acc1',
  summoner: 'Player',
  tag: 'LAS',
  server: 'LAS',
  summonerLevel: 100,
  soloTier: 'GOLD',
  soloDivision: 'II',
  soloLp: 50,
  soloWins: 40,
  soloLosses: 35,
  rankedInactivity: 'none',
  ...overrides,
});

function setup() {
  const prisma = {
    tournamentTeam: {
      findUnique: jest.fn(),
      updateMany: jest.fn().mockReturnValue('reopen'),
    },
    tournamentTeamMember: {
      findUnique: jest.fn(),
      create: jest.fn().mockReturnValue('create'),
      delete: jest.fn().mockReturnValue('delete'),
    },
    tournamentFreeAgent: { deleteMany: jest.fn().mockReturnValue('leave') },
    // The signed-in player's linked accounts.
    lolAccount: {
      findMany: jest.fn().mockResolvedValue([account()]),
      // The ownership check, answered from the same list.
      findFirst: jest.fn(async ({ where }: { where: { id: string } }) => {
        const linked = (await prisma.lolAccount.findMany()) as {
          id: string;
        }[];
        return linked.find((linkedAccount) => linkedAccount.id === where.id);
      }),
    },
    user: { updateMany: jest.fn() },
    $transaction: jest.fn().mockResolvedValue([]),
  };
  const moderation = { assertCanJoinTournaments: jest.fn() };
  // The real entry checks, so these tests cover them end to end.
  const entry = new TournamentEntryService(
    prisma as unknown as PrismaService,
    moderation as unknown as ModerationService,
    new EligibilityService([new RankCapRule()]),
    { refresh: jest.fn() } as unknown as EntryRefreshService,
  );
  const service = new TeamsService(prisma as unknown as PrismaService, entry);
  return { prisma, moderation, service };
}

describe('TeamsService.join', () => {
  const team = {
    id: 'team1',
    tournamentId: 't1',
    status: 'approved',
    tournament,
    _count: { members: 5 },
  };

  it('adds the player, drops their free agent entry and sends an approved team back to review', async () => {
    const { prisma, service } = setup();
    prisma.tournamentTeam.findUnique.mockResolvedValue(team);

    await expect(service.join('code', 'u1', 'acc1')).resolves.toEqual({
      ok: true,
      slug: 'copa',
    });
    expect(prisma.$transaction).toHaveBeenCalledWith([
      'leave',
      'create',
      'reopen',
    ]);
  });

  it('refuses a player above the rank cap', async () => {
    const { prisma, service } = setup();
    prisma.tournamentTeam.findUnique.mockResolvedValue({
      ...team,
      tournament: { ...tournament, rankCap: 'SILVER' },
    });

    await expect(service.join('code', 'u1', 'acc1')).rejects.toThrow(
      'No cumples los requisitos de este torneo. La cuenta está en Oro II, por encima del tope.',
    );
  });

  it('refuses an account from another server', async () => {
    const { prisma, service } = setup();
    prisma.tournamentTeam.findUnique.mockResolvedValue(team);
    prisma.lolAccount.findMany.mockResolvedValue([account({ server: 'LAN' })]);

    await expect(service.join('code', 'u1', 'acc1')).rejects.toThrow(/LAS/);
  });

  it("refuses someone else's account", async () => {
    const { prisma, service } = setup();
    prisma.tournamentTeam.findUnique.mockResolvedValue(team);
    // acc1 isn't among this player's accounts.
    prisma.lolAccount.findMany.mockResolvedValue([account({ id: 'acc2' })]);

    await expect(service.join('code', 'u1', 'acc1')).rejects.toThrow(
      'No tienes acceso a esta cuenta.',
    );
  });

  it('refuses a full team', async () => {
    const { prisma, service } = setup();
    prisma.tournamentTeam.findUnique.mockResolvedValue({
      ...team,
      _count: { members: 6 },
    });

    await expect(service.join('code', 'u1', 'acc1')).rejects.toThrow(
      'completo',
    );
  });

  it('refuses once registration closed', async () => {
    const { prisma, service } = setup();
    prisma.tournamentTeam.findUnique.mockResolvedValue({
      ...team,
      tournament: {
        ...tournament,
        registrationClosesAt: new Date(Date.now() - 1000),
      },
    });

    await expect(service.join('code', 'u1', 'acc1')).rejects.toThrow(
      'cerraron',
    );
  });
});

describe('TeamsService.removeMember', () => {
  const member = (userId: string) => ({
    id: 'm1',
    userId,
    team: { id: 'team1', captainId: 'captain', tournament },
  });

  it('lets the creator take a player out', async () => {
    const { prisma, service } = setup();
    prisma.tournamentTeamMember.findUnique.mockResolvedValue(member('player'));

    await expect(service.removeMember('m1', 'creator')).resolves.toEqual({
      ok: true,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(['delete', 'reopen']);
  });

  it('stops anyone else', async () => {
    const { prisma, service } = setup();
    prisma.tournamentTeamMember.findUnique.mockResolvedValue(member('player'));

    await expect(service.removeMember('m1', 'stranger')).rejects.toThrow(
      'No puedes sacar a este jugador.',
    );
  });

  it("doesn't let the captain leave their own team", async () => {
    const { prisma, service } = setup();
    prisma.tournamentTeamMember.findUnique.mockResolvedValue(member('captain'));

    await expect(service.removeMember('m1', 'captain')).rejects.toThrow(
      'capitán',
    );
  });
});
