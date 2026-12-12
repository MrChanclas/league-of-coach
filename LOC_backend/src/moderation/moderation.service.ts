import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BAN_POINTS } from './moderation.constants';

type ActiveStrike = { points: number; expiresAt: Date };

/**
 * Where a user stands given the strikes in force: how many points, whether
 * that keeps them out of tournaments and, if so, the moment enough of them
 * expire to let them back in.
 */
export function computeStanding(strikes: ActiveStrike[]) {
  const activePoints = strikes.reduce((sum, strike) => sum + strike.points, 0);
  const banned = activePoints >= BAN_POINTS;

  let bannedUntil: Date | null = null;
  if (banned) {
    let remaining = activePoints;
    const byExpiry = [...strikes].sort(
      (a, b) => a.expiresAt.getTime() - b.expiresAt.getTime(),
    );
    for (const strike of byExpiry) {
      remaining -= strike.points;
      if (remaining < BAN_POINTS) {
        bannedUntil = strike.expiresAt;
        break;
      }
    }
  }

  return { activePoints, banned, bannedUntil };
}

export function activeStrikeFilter(now = new Date()) {
  return { revokedAt: null, expiresAt: { gt: now } };
}

const DATE_FORMAT = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

@Injectable()
export class ModerationService {
  constructor(private readonly prisma: PrismaService) {}

  /** What the user sees about their own sanctions. */
  async getStanding(userId: string) {
    const strikes = await this.prisma.strike.findMany({
      where: { userId, ...activeStrikeFilter() },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        severity: true,
        points: true,
        reason: true,
        createdAt: true,
        expiresAt: true,
      },
    });
    return { ...computeStanding(strikes), strikes };
  }

  async assertCanJoinTournaments(userId: string): Promise<void> {
    const { banned, bannedUntil, activePoints } =
      await this.getStanding(userId);
    if (!banned) return;

    throw new ForbiddenException({
      code: 'TOURNAMENTS_BANNED',
      message: `Tienes ${activePoints} puntos de strikes vigentes y no puedes crear ni inscribirte en torneos hasta el ${DATE_FORMAT.format(bannedUntil ?? new Date())}.`,
    });
  }
}
