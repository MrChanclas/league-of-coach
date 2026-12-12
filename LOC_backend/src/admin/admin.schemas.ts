import { z } from 'zod';
import { STRIKE_SEVERITIES } from '../moderation/moderation.constants';

export const AdminLoginSchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(200),
});
export type AdminLoginInput = z.infer<typeof AdminLoginSchema>;

export const GiveStrikeSchema = z.object({
  severity: z.enum(STRIKE_SEVERITIES),
  reason: z
    .string()
    .trim()
    .min(3, 'Escribe el motivo del strike: el usuario lo verá.')
    .max(500),
});
export type GiveStrikeInput = z.infer<typeof GiveStrikeSchema>;

export const SetCreatorSchema = z.object({ approved: z.boolean() });

export const ListUsersQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
});
