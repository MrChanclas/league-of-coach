import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Tournament } from '@prisma/client';
import { ModerationService } from '../moderation/moderation.service';
import { PrismaService } from '../prisma/prisma.service';
import { EligibilityService } from './eligibility/eligibility.service';

// What the eligibility rules read from each linked account.
export const LINKED_ACCOUNT = {
  id: true,
  summoner: true,
  tag: true,
  server: true,
  summonerLevel: true,
  soloTier: true,
  soloDivision: true,
  soloLp: true,
  soloWins: true,
  soloLosses: true,
} as const;

/** Open tournaments take anyone; invite-only ones, whoever brings the code. */
export function hasAccess(
  tournament: Pick<Tournament, 'entryMode' | 'accessCode'>,
  code: string | undefined,
) {
  return (
    tournament.entryMode === 'open' ||
    (Boolean(code) && code === tournament.accessCode)
  );
}

/**
 * The checks every way into a tournament shares: creating a team, joining
 * one, or signing up as a free agent.
 */
@Injectable()
export class TournamentEntryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moderation: ModerationService,
    private readonly eligibility: EligibilityService,
  ) {}

  assertTakingEntries(tournament: Tournament) {
    if (
      tournament.status !== 'open' ||
      tournament.registrationClosesAt.getTime() <= Date.now()
    ) {
      throw new ConflictException(
        'Las inscripciones de este torneo ya cerraron.',
      );
    }
  }

  assertHasAccess(tournament: Tournament, code: string | undefined) {
    if (!hasAccess(tournament, code)) {
      throw new ForbiddenException(
        'Este torneo es por invitación: pídele el link al organizador.',
      );
    }
  }

  /** Not banned, their own account on the right server, and within the cap. */
  async assertCanEnter(
    tournament: Tournament,
    userId: string,
    accountId: string,
  ) {
    await this.moderation.assertCanJoinTournaments(userId);

    const accounts = await this.prisma.lolAccount.findMany({
      where: { userId },
      select: LINKED_ACCOUNT,
    });
    const account = accounts.find((linked) => linked.id === accountId);
    if (!account) {
      throw new ForbiddenException('No tienes acceso a esta cuenta.');
    }
    if (account.server.toUpperCase() !== tournament.server) {
      throw new BadRequestException(
        `El torneo se juega en ${tournament.server}: elige una cuenta de ese servidor.`,
      );
    }

    const { verdict, reasons } = this.eligibility.evaluate({
      tournament,
      account,
      linkedAccounts: accounts,
    });
    // 'review' still gets in: the creator decides when approving the team.
    if (verdict === 'fail') {
      throw new ForbiddenException(
        `No cumples los requisitos de este torneo. ${reasons.join('. ')}.`,
      );
    }
  }
}
