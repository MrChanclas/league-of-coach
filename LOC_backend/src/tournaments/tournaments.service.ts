import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { ModerationService } from '../moderation/moderation.service';
import { PrismaService } from '../prisma/prisma.service';
import { hasAccess } from './tournament-entry.service';
import type { CreateTournamentInput } from './tournaments.schemas';

const RIOT_ID = { summoner: true, tag: true } as const;

/** Lowercase, accentless, dash-separated: "Copa Ñandú 2" → "copa-nandu-2". */
export function slugify(name: string) {
  return (
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'torneo'
  );
}

/** A tournament's own lifecycle: who opens it, what the public sees, closing it. */
@Injectable()
export class TournamentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moderation: ModerationService,
  ) {}

  async isApprovedCreator(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { creatorApprovedAt: true },
    });
    return Boolean(user?.creatorApprovedAt);
  }

  async create(userId: string, input: CreateTournamentInput) {
    if (!(await this.isApprovedCreator(userId))) {
      throw new ForbiddenException(
        'Solo los creadores aprobados pueden crear torneos.',
      );
    }
    await this.moderation.assertCanJoinTournaments(userId);

    return this.prisma.tournament.create({
      data: {
        ...input,
        slug: await this.freeSlug(input.name),
        accessCode:
          input.entryMode === 'invite'
            ? randomBytes(9).toString('base64url')
            : null,
        creatorId: userId,
      },
      select: { id: true, slug: true },
    });
  }

  /** The creator's tournaments, newest first, with how many teams are in each state. */
  async listMine(userId: string) {
    const tournaments = await this.prisma.tournament.findMany({
      where: { creatorId: userId },
      orderBy: { createdAt: 'desc' },
      include: { teams: { select: { status: true } } },
    });
    return tournaments.map(({ teams, ...tournament }) => ({
      ...tournament,
      teamCounts: {
        pending: teams.filter((team) => team.status === 'pending').length,
        approved: teams.filter((team) => team.status === 'approved').length,
        rejected: teams.filter((team) => team.status === 'rejected').length,
      },
    }));
  }

  /** Open-entry tournaments still taking teams, soonest first. */
  async listOpen() {
    const tournaments = await this.prisma.tournament.findMany({
      where: {
        status: 'open',
        entryMode: 'open',
        registrationClosesAt: { gt: new Date() },
      },
      orderBy: { startsAt: 'asc' },
      take: 50,
      select: {
        slug: true,
        name: true,
        server: true,
        rankCap: true,
        maxTeams: true,
        startsAt: true,
        registrationClosesAt: true,
        creator: { select: { name: true } },
        _count: {
          select: { teams: { where: { status: { not: 'rejected' } } } },
        },
      },
    });
    return tournaments.map(({ creator, _count, ...tournament }) => ({
      ...tournament,
      creatorName: creator.name,
      teamCount: _count.teams,
    }));
  }

  /**
   * Everything the public page shows: no emails, only Riot IDs, never the
   * access code. `canRegister` says whether `code` lets this visitor sign up.
   */
  async getPublic(slug: string, code?: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        name: true,
        server: true,
        rankCap: true,
        maxTeams: true,
        registrationClosesAt: true,
        startsAt: true,
        rules: true,
        status: true,
        entryMode: true,
        accessCode: true,
        bestOf: true,
        finalBestOf: true,
        creator: { select: { name: true } },
        teams: {
          where: { status: { not: 'rejected' } },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            name: true,
            status: true,
            captainId: true,
            members: { select: { userId: true, account: { select: RIOT_ID } } },
          },
        },
        matches: {
          orderBy: [{ round: 'asc' }, { position: 'asc' }],
          select: {
            id: true,
            round: true,
            position: true,
            teamAId: true,
            teamBId: true,
            winnerId: true,
            scoreA: true,
            scoreB: true,
          },
        },
      },
    });
    if (!tournament) throw new NotFoundException('Este torneo no existe.');

    const { creator, teams, accessCode, ...rest } = tournament;
    return {
      ...rest,
      canRegister: hasAccess({ entryMode: rest.entryMode, accessCode }, code),
      creatorName: creator.name,
      teams: teams.map(({ captainId, members, ...team }) => {
        const captain = members.find((member) => member.userId === captainId);
        return {
          ...team,
          playerCount: members.length,
          captainRiotId: captain
            ? `${captain.account.summoner}#${captain.account.tag}`
            : null,
        };
      }),
    };
  }

  /** Only while it takes teams: past that, players already count on it. */
  async remove(tournamentId: string, userId: string) {
    const tournament = await this.getOwnedOrThrow(tournamentId, userId);
    if (tournament.status !== 'open') {
      throw new ConflictException('El torneo ya empezó: no se puede borrar.');
    }
    await this.prisma.tournament.delete({ where: { id: tournamentId } });
    return { ok: true };
  }

  async getOwnedOrThrow(tournamentId: string, userId: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
    });
    if (!tournament) throw new NotFoundException('Este torneo no existe.');
    if (tournament.creatorId !== userId) {
      throw new ForbiddenException('Este torneo no es tuyo.');
    }
    return tournament;
  }

  private async freeSlug(name: string) {
    const base = slugify(name);
    for (let attempt = 1; ; attempt++) {
      const slug = attempt === 1 ? base : `${base}-${attempt}`;
      const taken = await this.prisma.tournament.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (!taken) return slug;
    }
  }
}
