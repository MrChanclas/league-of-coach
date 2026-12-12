import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { isUniqueConstraintError, newInviteCode } from './teams.service';
import { TournamentEntryService } from './tournament-entry.service';
import { TEAM_MAX_PLAYERS, TEAM_MIN_PLAYERS } from './tournaments.constants';
import type { FormTeamInput, FreeAgentInput } from './tournaments.schemas';
import { TournamentsService } from './tournaments.service';

const STARTED = 'El torneo ya empezó: los equipos no cambian.';

/** Players who sign up without a team, and the creator placing them in one. */
@Injectable()
export class FreeAgentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entry: TournamentEntryService,
    private readonly tournaments: TournamentsService,
  ) {}

  async signUp(slug: string, userId: string, input: FreeAgentInput) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { slug },
    });
    if (!tournament) throw new NotFoundException('Este torneo no existe.');
    this.entry.assertTakingEntries(tournament);
    this.entry.assertHasAccess(tournament, input.accessCode);
    await this.entry.assertCanEnter(tournament, userId, input.accountId);

    const onTeam = await this.prisma.tournamentTeamMember.findUnique({
      where: { tournamentId_userId: { tournamentId: tournament.id, userId } },
      select: { id: true },
    });
    if (onTeam) {
      throw new ConflictException('Ya estás en un equipo de este torneo.');
    }

    try {
      return await this.prisma.tournamentFreeAgent.create({
        data: {
          tournamentId: tournament.id,
          userId,
          accountId: input.accountId,
          roles: input.roles,
        },
        select: { id: true },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('Ya postulaste a este torneo.');
      }
      throw error;
    }
  }

  /** The player withdraws, or the creator turns them down. */
  async withdraw(freeAgentId: string, userId: string) {
    const freeAgent = await this.prisma.tournamentFreeAgent.findUnique({
      where: { id: freeAgentId },
      include: { tournament: true },
    });
    if (!freeAgent)
      throw new NotFoundException('Esta postulación ya no existe.');
    if (![freeAgent.userId, freeAgent.tournament.creatorId].includes(userId)) {
      throw new ForbiddenException('No puedes retirar esta postulación.');
    }
    if (freeAgent.tournament.status !== 'open') {
      throw new ConflictException(STARTED);
    }
    await this.prisma.tournamentFreeAgent.delete({
      where: { id: freeAgentId },
    });
    return { ok: true };
  }

  /**
   * The creator builds a team out of free agents. With a full roster it
   * starts approved; short of players, the captain can invite the rest.
   */
  async formTeam(tournamentId: string, userId: string, input: FormTeamInput) {
    const tournament = await this.tournaments.getOwnedOrThrow(
      tournamentId,
      userId,
    );
    if (tournament.status !== 'open') throw new ConflictException(STARTED);
    const freeAgents = await this.findAvailable(
      tournamentId,
      input.freeAgentIds,
    );

    // shortcut: count-then-insert, as in TeamsService.create.
    const teams = await this.prisma.tournamentTeam.count({
      where: { tournamentId, status: { not: 'rejected' } },
    });
    if (teams >= tournament.maxTeams) {
      throw new ConflictException('El torneo ya no tiene cupos.');
    }

    const captain = freeAgents.find((agent) => agent.id === input.captainId)!;
    try {
      const [team] = await this.prisma.$transaction([
        this.prisma.tournamentTeam.create({
          data: {
            tournamentId,
            name: input.name,
            captainId: captain.userId,
            inviteCode: newInviteCode(),
            status:
              freeAgents.length >= TEAM_MIN_PLAYERS ? 'approved' : 'pending',
            members: {
              create: freeAgents.map((agent) => ({
                tournamentId,
                userId: agent.userId,
                accountId: agent.accountId,
              })),
            },
          },
          select: { id: true },
        }),
        this.prisma.tournamentFreeAgent.deleteMany({
          where: { id: { in: input.freeAgentIds } },
        }),
      ]);
      return team;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('Ya hay un equipo con ese nombre.');
      }
      throw error;
    }
  }

  /** The creator fills an existing team's open spots with free agents. */
  async addToTeam(teamId: string, userId: string, freeAgentIds: string[]) {
    const team = await this.prisma.tournamentTeam.findUnique({
      where: { id: teamId },
      include: { tournament: true, _count: { select: { members: true } } },
    });
    if (!team) throw new NotFoundException('Este equipo no existe.');
    if (team.tournament.creatorId !== userId) {
      throw new ForbiddenException('Este torneo no es tuyo.');
    }
    if (team.tournament.status !== 'open') throw new ConflictException(STARTED);
    if (team.status === 'rejected') {
      throw new ConflictException('Este equipo fue rechazado del torneo.');
    }
    const freeSpots = TEAM_MAX_PLAYERS - team._count.members;
    if (freeAgentIds.length > freeSpots) {
      throw new ConflictException(
        freeSpots === 0
          ? 'El equipo ya está completo.'
          : `Al equipo le ${freeSpots === 1 ? 'queda 1 cupo' : `quedan ${freeSpots} cupos`}.`,
      );
    }
    const freeAgents = await this.findAvailable(
      team.tournamentId,
      freeAgentIds,
    );

    // The creator made this change, so an approved team stays approved.
    await this.prisma.$transaction([
      this.prisma.tournamentTeamMember.createMany({
        data: freeAgents.map((agent) => ({
          tournamentId: team.tournamentId,
          teamId,
          userId: agent.userId,
          accountId: agent.accountId,
        })),
      }),
      this.prisma.tournamentFreeAgent.deleteMany({
        where: { id: { in: freeAgentIds } },
      }),
    ]);
    return { ok: true };
  }

  /** Tournaments the user signed up to without a team. */
  async listMine(userId: string) {
    const entries = await this.prisma.tournamentFreeAgent.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        roles: true,
        account: { select: { summoner: true, tag: true } },
        tournament: {
          select: {
            slug: true,
            name: true,
            server: true,
            startsAt: true,
            status: true,
          },
        },
      },
    });
    return entries.map(({ account, ...entry }) => ({
      ...entry,
      riotId: `${account.summoner}#${account.tag}`,
    }));
  }

  private async findAvailable(tournamentId: string, ids: string[]) {
    const freeAgents = await this.prisma.tournamentFreeAgent.findMany({
      where: { id: { in: ids }, tournamentId },
    });
    if (freeAgents.length !== ids.length) {
      throw new BadRequestException(
        'Alguno de esos jugadores ya no está disponible: recarga la lista.',
      );
    }
    return freeAgents;
  }
}
