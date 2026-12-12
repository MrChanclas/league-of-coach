import { z } from 'zod';
import { TIER_ORDER } from '../common/rank-order';
import { ROLE_KEYS } from '../common/role-performance';
import {
  ENTRY_MODES,
  SERIES_OPTIONS,
  TEAM_MAX_PLAYERS,
  TEAM_SIZE_OPTIONS,
  TOURNAMENT_SERVERS,
} from './tournaments.constants';

const seriesLength = z
  .number()
  .int()
  .refine((value) => (SERIES_OPTIONS as readonly number[]).includes(value), {
    message: 'Las series pueden ser al mejor de 1, 3 o 5.',
  });

// The private link's code, for tournaments by invitation.
const accessCode = z.string().trim().max(40).optional();

const freeAgentIds = z
  .array(z.string().min(1))
  .min(1)
  .max(TEAM_MAX_PLAYERS)
  .refine((ids) => new Set(ids).size === ids.length, {
    message: 'Hay jugadores repetidos.',
  });

export const CreateTournamentSchema = z
  .object({
    name: z.string().trim().min(3).max(60),
    server: z.enum(TOURNAMENT_SERVERS),
    // null = sin tope.
    rankCap: z.enum(TIER_ORDER).nullable(),
    maxTeams: z
      .number()
      .int()
      .refine(
        (value) => (TEAM_SIZE_OPTIONS as readonly number[]).includes(value),
        {
          message: 'Los cupos pueden ser 8 o 16 equipos.',
        },
      ),
    registrationClosesAt: z.coerce.date(),
    startsAt: z.coerce.date(),
    rules: z.string().trim().max(2000).default(''),
    entryMode: z.enum(ENTRY_MODES),
    bestOf: seriesLength,
    finalBestOf: seriesLength,
  })
  .refine((input) => input.registrationClosesAt.getTime() > Date.now(), {
    message: 'El cierre de inscripciones tiene que ser en el futuro.',
    path: ['registrationClosesAt'],
  })
  .refine((input) => input.startsAt >= input.registrationClosesAt, {
    message: 'El torneo tiene que empezar después del cierre de inscripciones.',
    path: ['startsAt'],
  });
export type CreateTournamentInput = z.infer<typeof CreateTournamentSchema>;

export const CreateTeamSchema = z.object({
  name: z.string().trim().min(2).max(40),
  accountId: z.string().min(1),
  accessCode,
});
export type CreateTeamInput = z.infer<typeof CreateTeamSchema>;

export const JoinTeamSchema = z.object({ accountId: z.string().min(1) });

export const ReviewTeamSchema = z
  .object({
    decision: z.enum(['approve', 'reject', 'changes']),
    note: z.string().trim().max(300).optional(),
  })
  .refine(
    (input) => input.decision === 'approve' || (input.note?.length ?? 0) >= 3,
    {
      message:
        'Escribe qué tiene que cambiar el equipo: sus jugadores lo verán.',
      path: ['note'],
    },
  );
export type ReviewTeamInput = z.infer<typeof ReviewTeamSchema>;

export const FreeAgentSchema = z.object({
  accountId: z.string().min(1),
  roles: z
    .array(z.enum(ROLE_KEYS))
    .min(1, 'Elige al menos una línea.')
    .max(ROLE_KEYS.length)
    .transform((roles) => [...new Set(roles)]),
  accessCode,
});
export type FreeAgentInput = z.infer<typeof FreeAgentSchema>;

export const FormTeamSchema = z
  .object({
    name: z.string().trim().min(2).max(40),
    // One of freeAgentIds: the player who gets the team's invite link.
    captainId: z.string().min(1),
    freeAgentIds,
  })
  .refine((input) => input.freeAgentIds.includes(input.captainId), {
    message: 'El capitán tiene que ser uno de los jugadores elegidos.',
    path: ['captainId'],
  });
export type FormTeamInput = z.infer<typeof FormTeamSchema>;

export const AddFreeAgentsSchema = z.object({ freeAgentIds });

const gamesWon = z.number().int().min(0).max(3);
export const RecordResultSchema = z.object({
  scoreA: gamesWon,
  scoreB: gamesWon,
});
export type RecordResultInput = z.infer<typeof RecordResultSchema>;
