import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { buildBracket, nextSlot, seriesWinner } from './bracket';
import { MIN_BRACKET_TEAMS } from './tournaments.constants';
import type { RecordResultInput } from './tournaments.schemas';
import { TournamentsService } from './tournaments.service';

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Turns the approved teams into a bracket and moves winners through it. */
@Injectable()
export class BracketService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tournaments: TournamentsService,
  ) {}

  /** Closes registration: pending teams are left out. Seeds are drawn at random. */
  async generate(tournamentId: string, userId: string) {
    const tournament = await this.tournaments.getOwnedOrThrow(
      tournamentId,
      userId,
    );
    if (tournament.status !== 'open') {
      throw new ConflictException('El bracket de este torneo ya existe.');
    }
    const teams = await this.prisma.tournamentTeam.findMany({
      where: { tournamentId, status: 'approved' },
      select: { id: true },
    });
    if (teams.length < MIN_BRACKET_TEAMS) {
      throw new ConflictException(
        `Hacen falta al menos ${MIN_BRACKET_TEAMS} equipos aprobados.`,
      );
    }

    const matches = buildBracket(shuffle(teams.map((team) => team.id)));
    await this.prisma.$transaction([
      this.prisma.tournamentMatch.createMany({
        data: matches.map((match) => ({ ...match, tournamentId })),
      }),
      this.prisma.tournament.update({
        where: { id: tournamentId },
        data: { status: 'in_progress' },
      }),
    ]);
    return { ok: true };
  }

  /**
   * Records (or corrects) a series' score and moves the winner on. A result
   * can only change while the next match hasn't been decided.
   */
  async recordResult(
    matchId: string,
    userId: string,
    { scoreA, scoreB }: RecordResultInput,
  ) {
    const match = await this.prisma.tournamentMatch.findUnique({
      where: { id: matchId },
      include: { tournament: true },
    });
    if (!match) throw new NotFoundException('Esta partida no existe.');
    if (match.tournament.creatorId !== userId) {
      throw new ForbiddenException('Este torneo no es tuyo.');
    }
    if (!match.teamAId || !match.teamBId) {
      throw new ConflictException(
        'Esta partida todavía no tiene a sus dos equipos.',
      );
    }

    const slot = nextSlot(match.round, match.position);
    const next = await this.prisma.tournamentMatch.findUnique({
      where: {
        tournamentId_round_position: {
          tournamentId: match.tournamentId,
          round: slot.round,
          position: slot.position,
        },
      },
    });
    if (next?.winnerId) {
      throw new ConflictException(
        'La partida siguiente ya tiene ganador: corrige esa primero.',
      );
    }

    // No next match: this is the final.
    const bestOf = next
      ? match.tournament.bestOf
      : match.tournament.finalBestOf;
    const side = seriesWinner(bestOf, scoreA, scoreB);
    if (!side) {
      throw new BadRequestException(
        `Esta serie es al mejor de ${bestOf}: el ganador suma ${Math.ceil(bestOf / 2)}.`,
      );
    }
    const teamId = side === 'A' ? match.teamAId : match.teamBId;

    await this.prisma.$transaction([
      this.prisma.tournamentMatch.update({
        where: { id: matchId },
        data: { winnerId: teamId, scoreA, scoreB },
      }),
      next
        ? this.prisma.tournamentMatch.update({
            where: { id: next.id },
            data: { [slot.side]: teamId },
          })
        : this.prisma.tournament.update({
            where: { id: match.tournamentId },
            data: { status: 'finished' },
          }),
    ]);
    return { ok: true };
  }
}
