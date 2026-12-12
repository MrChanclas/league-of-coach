import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { TournamentEntryService } from './tournament-entry.service';
import { TEAM_MAX_PLAYERS } from './tournaments.constants';
import type { CreateTeamInput } from './tournaments.schemas';

const RIOT_ID = { summoner: true, tag: true } as const;

export function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

export function newInviteCode() {
  return randomBytes(6).toString('base64url');
}

/** Registration: captains create teams, players join with an invite, rosters change. */
@Injectable()
export class TeamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entry: TournamentEntryService,
  ) {}

  async create(slug: string, userId: string, input: CreateTeamInput) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { slug },
    });
    if (!tournament) throw new NotFoundException('Este torneo no existe.');
    this.entry.assertTakingEntries(tournament);
    this.entry.assertHasAccess(tournament, input.accessCode);
    await this.entry.assertCanEnter(tournament, userId, input.accountId);

    // shortcut: count-then-insert, so two captains signing up at the same
    // moment can pass the cap by one team; lock the row if that ever matters.
    const teams = await this.prisma.tournamentTeam.count({
      where: { tournamentId: tournament.id, status: { not: 'rejected' } },
    });
    if (teams >= tournament.maxTeams) {
      throw new ConflictException('El torneo ya no tiene cupos.');
    }

    try {
      const [, team] = await this.prisma.$transaction([
        this.leaveFreeAgents(tournament.id, userId),
        this.prisma.tournamentTeam.create({
          data: {
            tournamentId: tournament.id,
            name: input.name,
            captainId: userId,
            inviteCode: newInviteCode(),
            members: {
              create: {
                tournamentId: tournament.id,
                userId,
                accountId: input.accountId,
              },
            },
          },
          select: { id: true, inviteCode: true },
        }),
      ]);
      return team;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          'Ya hay un equipo con ese nombre, o ya estás en otro equipo de este torneo.',
        );
      }
      throw error;
    }
  }

  /** What an invite link shows before joining; public, so it works signed out. */
  async getInvite(code: string) {
    const team = await this.prisma.tournamentTeam.findUnique({
      where: { inviteCode: code },
      select: {
        id: true,
        name: true,
        status: true,
        _count: { select: { members: true } },
        tournament: {
          select: { slug: true, name: true, server: true, rankCap: true },
        },
      },
    });
    if (!team) throw new NotFoundException('Esta invitación no existe.');
    const { _count, ...rest } = team;
    return { ...rest, playerCount: _count.members };
  }

  async join(code: string, userId: string, accountId: string) {
    const team = await this.prisma.tournamentTeam.findUnique({
      where: { inviteCode: code },
      include: { tournament: true, _count: { select: { members: true } } },
    });
    if (!team) throw new NotFoundException('Esta invitación no existe.');
    // No access code here: the team's own invite already proves the way in.
    this.entry.assertTakingEntries(team.tournament);
    if (team.status === 'rejected') {
      throw new ConflictException('Este equipo fue rechazado del torneo.');
    }
    if (team._count.members >= TEAM_MAX_PLAYERS) {
      throw new ConflictException('El equipo ya está completo.');
    }
    await this.entry.assertCanEnter(team.tournament, userId, accountId);

    try {
      await this.prisma.$transaction([
        this.leaveFreeAgents(team.tournamentId, userId),
        this.prisma.tournamentTeamMember.create({
          data: {
            tournamentId: team.tournamentId,
            teamId: team.id,
            userId,
            accountId,
          },
        }),
        this.reopenReview(team.id),
      ]);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('Ya estás en un equipo de este torneo.');
      }
      throw error;
    }
    return { ok: true, slug: team.tournament.slug };
  }

  /**
   * A player leaves, or the captain or the creator takes them out. The
   * captain can't leave their own team: they delete it instead.
   */
  async removeMember(memberId: string, userId: string) {
    const member = await this.prisma.tournamentTeamMember.findUnique({
      where: { id: memberId },
      include: { team: { include: { tournament: true } } },
    });
    if (!member)
      throw new NotFoundException('Este jugador ya no está en el equipo.');
    const { team } = member;

    const allowed = [member.userId, team.captainId, team.tournament.creatorId];
    if (!allowed.includes(userId)) {
      throw new ForbiddenException('No puedes sacar a este jugador.');
    }
    if (member.userId === team.captainId) {
      throw new BadRequestException(
        'El capitán no puede salir de su equipo: bórralo si ya no juegan.',
      );
    }
    if (team.tournament.status !== 'open') {
      throw new ConflictException(
        'El torneo ya empezó: los equipos no cambian.',
      );
    }

    await this.prisma.$transaction([
      this.prisma.tournamentTeamMember.delete({ where: { id: memberId } }),
      this.reopenReview(team.id),
    ]);
    return { ok: true };
  }

  async removeTeam(teamId: string, userId: string) {
    const team = await this.prisma.tournamentTeam.findUnique({
      where: { id: teamId },
      include: { tournament: true },
    });
    if (!team) throw new NotFoundException('Este equipo no existe.');
    if (![team.captainId, team.tournament.creatorId].includes(userId)) {
      throw new ForbiddenException(
        'Solo el capitán o el organizador pueden borrar el equipo.',
      );
    }
    if (team.tournament.status !== 'open') {
      throw new ConflictException(
        'El torneo ya empezó: los equipos no cambian.',
      );
    }
    await this.prisma.tournamentTeam.delete({ where: { id: teamId } });
    return { ok: true };
  }

  /** The teams the user plays in; the invite code only for their captain. */
  async listMine(userId: string) {
    const entries = await this.prisma.tournamentTeamMember.findMany({
      where: { userId },
      orderBy: { joinedAt: 'desc' },
      select: {
        id: true,
        team: {
          select: {
            id: true,
            name: true,
            status: true,
            reviewNote: true,
            captainId: true,
            inviteCode: true,
            tournament: {
              select: {
                slug: true,
                name: true,
                server: true,
                startsAt: true,
                status: true,
              },
            },
            members: {
              orderBy: { joinedAt: 'asc' },
              select: { id: true, userId: true, account: { select: RIOT_ID } },
            },
          },
        },
      },
    });

    return entries.map(
      ({ id, team: { captainId, inviteCode, members, ...team } }) => ({
        memberId: id,
        ...team,
        isCaptain: captainId === userId,
        inviteCode: captainId === userId ? inviteCode : null,
        members: members.map((member) => ({
          id: member.id,
          riotId: `${member.account.summoner}#${member.account.tag}`,
          isCaptain: member.userId === captainId,
          isMe: member.userId === userId,
        })),
      }),
    );
  }

  // A free agent who finds a team on their own stops being one.
  private leaveFreeAgents(tournamentId: string, userId: string) {
    return this.prisma.tournamentFreeAgent.deleteMany({
      where: { tournamentId, userId },
    });
  }

  // Any roster change needs the creator's eyes again.
  private reopenReview(teamId: string) {
    return this.prisma.tournamentTeam.updateMany({
      where: { id: teamId, status: 'approved' },
      data: { status: 'pending' },
    });
  }
}
