import { z } from 'zod';
import { STRIKE_SEVERITIES } from '../moderation/moderation.constants';
import { ACCOUNT_PURPOSES } from '../users/account-purpose.service';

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

// No 'create': users sign up through Clerk.
export const UpdateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    // 'admin' opens the Clerk-side admin routes (see AuthzService.assertAdmin).
    role: z.enum(['user', 'admin']),
    // The admin can switch it either way, past the tournament lock.
    accountPurpose: z.enum(ACCOUNT_PURPOSES),
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, {
    message: 'No hay nada que cambiar.',
  });
export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;

export const ListUsersQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
});
