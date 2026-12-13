import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminFetch } from '../lib/adminApi'
import { apiFetch } from '../lib/api'
import type {
  AdminLoginResponse,
  AdminOverview,
  AdminStrike,
  AdminUser,
  AdminUserUpdate,
  StrikeSeverity,
} from '../types/admin'

// Everything admin shares the 'admin' prefix, so one invalidation refreshes
// the whole panel after a decision.
const adminKeys = {
  all: () => ['admin'] as const,
  overview: () => ['admin', 'overview'] as const,
  users: (search: string) => ['admin', 'users', search] as const,
  userStrikes: (userId: string) => ['admin', 'users', userId, 'strikes'] as const,
}

export function useAdminLoginMutation() {
  return useMutation({
    mutationFn: (input: { username: string; password: string }) =>
      apiFetch<AdminLoginResponse>('/admin/login', { method: 'POST', body: input }),
  })
}

export function useAdminOverview() {
  return useQuery({ queryKey: adminKeys.overview(), queryFn: () => adminFetch<AdminOverview>('/overview') })
}

export function useAdminUsers(search: string) {
  return useQuery({
    queryKey: adminKeys.users(search),
    queryFn: () => adminFetch<AdminUser[]>(`/users${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  })
}

export function useAdminUserStrikes(userId: string | null) {
  return useQuery({
    queryKey: adminKeys.userStrikes(userId ?? ''),
    queryFn: () => adminFetch<AdminStrike[]>(`/users/${userId}/strikes`),
    enabled: Boolean(userId),
  })
}

export function useGiveStrikeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, severity, reason }: { userId: string; severity: StrikeSeverity; reason: string }) =>
      adminFetch(`/users/${userId}/strikes`, { method: 'POST', body: { severity, reason: reason.trim() } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.all() }),
  })
}

export function useSetCreatorMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, approved }: { userId: string; approved: boolean }) =>
      adminFetch(`/users/${userId}/creator`, { method: 'POST', body: { approved } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.all() }),
  })
}

export function useUpdateUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, changes }: { userId: string; changes: AdminUserUpdate }) =>
      adminFetch(`/users/${userId}`, { method: 'PATCH', body: changes }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.all() }),
  })
}

export function useDeleteUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) => adminFetch(`/users/${userId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.all() }),
  })
}

export function useRevokeStrikeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (strikeId: string) => adminFetch(`/strikes/${strikeId}/revoke`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.all() }),
  })
}
