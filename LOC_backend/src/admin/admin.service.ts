import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  STRIKE_POINTS,
  STRIKE_TTL_MS,
} from '../moderation/moderation.constants';
import {
  activeStrikeFilter,
  computeStanding,
} from '../moderation/moderation.service';
import type { GiveStrikeInput, UpdateUserInput } from './admin.schemas';

// The panel lists at most this many rows per view; enough for this
// community's size, and search narrows users down past it.
const LIST_LIMIT = 200;

const ACCOUNT_SUMMARY = {
  id: true,
  summoner: true,
  tag: true,
  server: true,
  soloTier: true,
  soloDivision: true,
  soloLp: true,
} as const;

const STANDING_FIELDS = { points: true, expiresAt: true } as const;

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async overview() {
    const [users, accounts, creators, openTournaments, strikes] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.lolAccount.count(),
        this.prisma.user.count({ where: { creatorApprovedAt: { not: null } } }),
        this.prisma.tournament.count({
          where: { status: { not: 'finished' } },
        }),
        this.prisma.strike.findMany({
          where: activeStrikeFilter(),
          select: { userId: true, ...STANDING_FIELDS },
        }),
      ]);

    const byUser = new Map<string, typeof strikes>();
    for (const strike of strikes) {
      byUser.set(strike.userId, [...(byUser.get(strike.userId) ?? []), strike]);
    }
    const bannedUsers = [...byUser.values()].filter(
      (userStrikes) => computeStanding(userStrikes).banned,
    ).length;

    return {
      users,
      accounts,
      creators,
      openTournaments,
      usersWithStrikes: byUser.size,
      bannedUsers,
    };
  }

  async listUsers(search?: string) {
    const contains = search
      ? { contains: search, mode: 'insensitive' as const }
      : undefined;
    const users = await this.prisma.user.findMany({
      where: contains
        ? {
            OR: [
              { name: contains },
              { email: contains },
              { accounts: { some: { summoner: contains } } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      take: LIST_LIMIT,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        accountPurpose: true,
        discordUsername: true,
        createdAt: true,
        creatorApprovedAt: true,
        accounts: { select: ACCOUNT_SUMMARY },
        strikes: { where: activeStrikeFilter(), select: STANDING_FIELDS },
      },
    });

    return users.map(({ strikes, ...user }) => ({
      ...user,
      ...computeStanding(strikes),
    }));
  }

  /** Every strike the user ever got, expired and revoked included. */
  async listUserStrikes(userId: string) {
    const now = Date.now();
    const strikes = await this.prisma.strike.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        severity: true,
        points: true,
        reason: true,
        createdAt: true,
        expiresAt: true,
        revokedAt: true,
        reportId: true,
      },
    });
    return strikes.map((strike) => ({
      ...strike,
      active: !strike.revokedAt && strike.expiresAt.getTime() > now,
    }));
  }

  async giveStrike(userId: string, input: GiveStrikeInput) {
    await this.assertUserExists(userId);
    await this.prisma.strike.create({
      data: {
        userId,
        severity: input.severity,
        points: STRIKE_POINTS[input.severity],
        reason: input.reason,
        expiresAt: new Date(Date.now() + STRIKE_TTL_MS),
      },
    });
    const strikes = await this.prisma.strike.findMany({
      where: { userId, ...activeStrikeFilter() },
      select: STANDING_FIELDS,
    });
    return computeStanding(strikes);
  }

  async setCreator(userId: string, approved: boolean) {
    await this.assertUserExists(userId);
    const { creatorApprovedAt } = await this.prisma.user.update({
      where: { id: userId },
      data: { creatorApprovedAt: approved ? new Date() : null },
      select: { creatorApprovedAt: true },
    });
    return { creatorApprovedAt };
  }

  async updateUser(userId: string, input: UpdateUserInput) {
    await this.assertUserExists(userId);
    return this.prisma.user.update({
      where: { id: userId },
      data: input,
      select: { id: true, name: true, role: true, accountPurpose: true },
    });
  }

  async revokeStrike(strikeId: string) {
    const { count } = await this.prisma.strike.updateMany({
      where: { id: strikeId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) {
      throw new NotFoundException('Este strike no existe o ya fue anulado.');
    }
    return { ok: true };
  }

  async userName(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    if (!user) throw new NotFoundException('Este usuario no existe.');
    return user.name;
  }

  private async assertUserExists(userId: string) {
    await this.userName(userId);
  }
}
