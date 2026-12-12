import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const ACCOUNT_PURPOSES = ['tournament', 'analysis'] as const;
export type AccountPurpose = (typeof ACCOUNT_PURPOSES)[number];

// A tournament stops holding the analysis back once it finishes, or a week
// after it starts if its creator never closes it.
const HOLD_AFTER_START_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * What the user signed up for. 'tournament' keeps their accounts off the
 * season backfill and the rank polling, which spend most of the Riot key.
 */
@Injectable()
export class AccountPurposeService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The tournament that keeps a tournament user from turning the analysis
   * on, so its backfill doesn't compete with the checks of players still
   * signing up. Null once nothing holds it back.
   */
  async analysisLock(userId: string) {
    const startedAfter = new Date(Date.now() - HOLD_AFTER_START_MS);
    const select = { name: true, startsAt: true } as const;
    const [member, freeAgent] = await Promise.all([
      this.prisma.tournamentTeamMember.findFirst({
        where: {
          userId,
          team: { status: { not: 'rejected' } },
          tournament: {
            status: { in: ['open', 'in_progress'] },
            startsAt: { gt: startedAfter },
          },
        },
        orderBy: { tournament: { startsAt: 'desc' } },
        select: { tournament: { select } },
      }),
      // A free agent nobody picked stops counting once the tournament starts.
      this.prisma.tournamentFreeAgent.findFirst({
        where: {
          userId,
          tournament: { status: 'open', startsAt: { gt: startedAfter } },
        },
        orderBy: { tournament: { startsAt: 'desc' } },
        select: { tournament: { select } },
      }),
    ]);

    const tournament = [member?.tournament, freeAgent?.tournament]
      .filter((entry) => entry !== undefined)
      .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime())[0];
    if (!tournament) return null;
    return {
      tournament: tournament.name,
      until: new Date(tournament.startsAt.getTime() + HOLD_AFTER_START_MS),
    };
  }

  async setPurpose(userId: string, purpose: AccountPurpose) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { accountPurpose: true },
    });
    if (user.accountPurpose === purpose) return { accountPurpose: purpose };
    // Analysis is the full product; nothing goes back from it.
    if (user.accountPurpose === 'analysis') {
      throw new ConflictException('Tu cuenta ya tiene el análisis activo.');
    }

    if (purpose === 'analysis') {
      const lock = await this.analysisLock(userId);
      if (lock) {
        const until = lock.until.toLocaleDateString('es-CL', {
          day: 'numeric',
          month: 'long',
          timeZone: 'America/Santiago',
        });
        throw new ConflictException(
          `Podrás activar el análisis cuando termine «${lock.tournament}» (a más tardar el ${until}).`,
        );
      }
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { accountPurpose: purpose },
    });
    return { accountPurpose: purpose };
  }
}
