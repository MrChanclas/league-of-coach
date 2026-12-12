import type { PrismaService } from '../prisma/prisma.service';
import { AccountPurposeService } from './account-purpose.service';

function setup(accountPurpose: string | null) {
  const prisma = {
    user: {
      findUniqueOrThrow: jest.fn().mockResolvedValue({ accountPurpose }),
      update: jest.fn(),
    },
    tournamentTeamMember: { findFirst: jest.fn().mockResolvedValue(null) },
    tournamentFreeAgent: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const service = new AccountPurposeService(prisma as unknown as PrismaService);
  return { prisma, service };
}

describe('AccountPurposeService.setPurpose', () => {
  it('turns the analysis on for a tournament user with no tournament going', async () => {
    const { prisma, service } = setup('tournament');

    await expect(service.setPurpose('u1', 'analysis')).resolves.toEqual({
      accountPurpose: 'analysis',
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { accountPurpose: 'analysis' },
    });
  });

  it('holds the analysis while a tournament the player is in is going', async () => {
    const { prisma, service } = setup('tournament');
    prisma.tournamentTeamMember.findFirst.mockResolvedValue({
      tournament: {
        name: 'Copa de la comunidad',
        startsAt: new Date('2026-12-20T22:00:00Z'),
      },
    });

    await expect(service.setPurpose('u1', 'analysis')).rejects.toThrow(
      'Podrás activar el análisis cuando termine «Copa de la comunidad» (a más tardar el 27 de diciembre).',
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('never takes the analysis back', async () => {
    const { service } = setup('analysis');

    await expect(service.setPurpose('u1', 'tournament')).rejects.toThrow(
      'Tu cuenta ya tiene el análisis activo.',
    );
  });
});
