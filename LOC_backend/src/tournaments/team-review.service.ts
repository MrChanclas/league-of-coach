import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  EligibilityService,
  worstVerdict,
} from './eligibility/eligibility.service';
import type { LinkedAccount } from './eligibility/eligibility-rule';
import { LINKED_ACCOUNT } from './tournament-entry.service';
import { TEAM_MIN_PLAYERS } from './tournaments.constants';
import type { ReviewTeamInput } from './tournaments.schemas';
import { TournamentsService } from './tournaments.service';

/** The creator's side of registration: each player's check, and approving teams. */
@Injectable()
export class TeamReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tournaments: TournamentsService,
    private readonly eligibility: EligibilityService,
  ) {}

  async list(tournamentId: string, userId: string) {
    const tournament = await this.tournaments.getOwnedOrThrow(
      tournamentId,
      userId,
    );
    const teams = await this.prisma.tournamentTeam.findMany({
      where: { tournamentId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        status: true,
        reviewNote: true,
        captainId: true,
        captain: { select: { discordUsername: true } },
        members: {
          orderBy: { joinedAt: 'asc' },
          select: {
            id: true,
            userId: true,
            account: { select: LINKED_ACCOUNT },
            user: { select: { accounts: { select: LINKED_ACCOUNT } } },
          },
        },
      },
    });

    const freeAgents = await this.prisma.tournamentFreeAgent.findMany({
      where: { tournamentId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        roles: true,
        user: {
          select: {
            discordUsername: true,
            accounts: { select: LINKED_ACCOUNT },
          },
        },
        account: { select: LINKED_ACCOUNT },
      },
    });

    const describe = (
      account: LinkedAccount,
      linkedAccounts: LinkedAccount[],
    ) => {
      const games = account.soloWins + account.soloLosses;
      return {
        riotId: `${account.summoner}#${account.tag}`,
        soloTier: account.soloTier,
        soloDivision: account.soloDivision,
        summonerLevel: account.summonerLevel,
        soloGames: games,
        soloWinrate: games > 0 ? account.soloWins / games : null,
        eligibility: this.eligibility.evaluate({
          tournament,
          account,
          linkedAccounts,
        }),
      };
    };

    return {
      tournament,
      freeAgents: freeAgents.map(({ user, account, ...agent }) => ({
        ...agent,
        discord: user.discordUsername,
        ...describe(account, user.accounts),
      })),
      teams: teams.map(({ captain, captainId, members, ...team }) => {
        const players = members.map(
          ({ id, userId: memberUserId, account, user }) => ({
            id,
            isCaptain: memberUserId === captainId,
            ...describe(account, user.accounts),
          }),
        );
        return {
          ...team,
          captainDiscord: captain.discordUsername,
          verdict: worstVerdict(
            players.map((player) => player.eligibility.verdict),
          ),
          players,
        };
      }),
    };
  }

  async decide(teamId: string, userId: string, input: ReviewTeamInput) {
    const team = await this.prisma.tournamentTeam.findUnique({
      where: { id: teamId },
      include: { tournament: true, _count: { select: { members: true } } },
    });
    if (!team) throw new NotFoundException('Este equipo no existe.');
    if (team.tournament.creatorId !== userId) {
      throw new ForbiddenException('Este torneo no es tuyo.');
    }
    if (team.tournament.status !== 'open') {
      throw new ConflictException(
        'El torneo ya empezó: los equipos no cambian.',
      );
    }
    if (
      input.decision === 'approve' &&
      team._count.members < TEAM_MIN_PLAYERS
    ) {
      throw new ConflictException(
        `El equipo tiene ${team._count.members} jugadores: hacen falta al menos ${TEAM_MIN_PLAYERS}.`,
      );
    }

    const status = {
      approve: 'approved',
      reject: 'rejected',
      changes: 'pending',
    }[input.decision];
    return this.prisma.tournamentTeam.update({
      where: { id: teamId },
      data: {
        status,
        reviewNote: input.decision === 'approve' ? null : input.note,
      },
      select: { id: true, status: true, reviewNote: true },
    });
  }
}
