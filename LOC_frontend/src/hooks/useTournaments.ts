import { useAuth } from '@clerk/clerk-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../lib/api'
import { queryKeys } from '../constants'
import type {
  CreateTournamentInput,
  MyTournaments,
  OpenTournament,
  PublicTournament,
  ReviewDecision,
  Standing,
  TeamInvite,
  TournamentReview,
} from '../types/tournaments'

export function useStanding(enabled: boolean) {
  const { getToken } = useAuth()
  return useQuery({
    queryKey: queryKeys.standing(),
    queryFn: async () => apiFetch<Standing>('/moderation/standing', { token: await getToken() }),
    enabled,
  })
}

export function useMyTournaments(enabled: boolean) {
  const { getToken } = useAuth()
  return useQuery({
    queryKey: queryKeys.myTournaments(),
    queryFn: async () => apiFetch<MyTournaments>('/tournaments/me', { token: await getToken() }),
    enabled,
  })
}

export function useOpenTournaments() {
  return useQuery({
    queryKey: queryKeys.openTournaments(),
    queryFn: () => apiFetch<OpenTournament[]>('/tournaments/open'),
  })
}

export function usePublicTournament(slug: string, accessCode: string | null = null) {
  return useQuery({
    queryKey: queryKeys.tournament(slug, accessCode ?? ''),
    queryFn: () =>
      apiFetch<PublicTournament>(
        `/tournaments/by-slug/${encodeURIComponent(slug)}${accessCode ? `?acceso=${encodeURIComponent(accessCode)}` : ''}`,
      ),
    enabled: Boolean(slug),
    retry: false,
  })
}

export function useTeamInvite(code: string | null) {
  return useQuery({
    queryKey: queryKeys.tournamentInvite(code ?? ''),
    queryFn: () => apiFetch<TeamInvite>(`/tournaments/invites/${encodeURIComponent(code ?? '')}`),
    enabled: Boolean(code),
    retry: false,
  })
}

export function useTournamentReview(tournamentId: string) {
  const { getToken } = useAuth()
  return useQuery({
    queryKey: queryKeys.tournamentReview(tournamentId),
    queryFn: async () => apiFetch<TournamentReview>(`/tournaments/${tournamentId}/review`, { token: await getToken() }),
  })
}

/**
 * Unlike the hooks in useApiMutations, these refresh every tournament view
 * themselves: any action here can change the lists, the review and the
 * public page at once.
 */
function useTournamentMutation<TInput, TResult = unknown>(
  request: (input: TInput, token: string | null) => Promise<TResult>,
) {
  const { getToken } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: TInput) => request(input, await getToken()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.tournaments() }),
  })
}

export const useCreateTournament = () =>
  useTournamentMutation((input: CreateTournamentInput, token) =>
    apiFetch<{ id: string; slug: string }>('/tournaments', { method: 'POST', token, body: input }),
  )

export const useDeleteTournament = () =>
  useTournamentMutation((tournamentId: string, token) =>
    apiFetch(`/tournaments/${tournamentId}`, { method: 'DELETE', token }),
  )

type EntryInput = { slug: string; accountId: string; accessCode: string | null }

export const useCreateTeam = () =>
  useTournamentMutation(({ slug, accessCode, ...body }: EntryInput & { name: string }, token) =>
    apiFetch<{ id: string; inviteCode: string }>(`/tournaments/by-slug/${encodeURIComponent(slug)}/teams`, {
      method: 'POST',
      token,
      body: { ...body, accessCode: accessCode ?? undefined },
    }),
  )

export const useSignUpFreeAgent = () =>
  useTournamentMutation(({ slug, accessCode, ...body }: EntryInput & { roles: string[] }, token) =>
    apiFetch<{ id: string }>(`/tournaments/by-slug/${encodeURIComponent(slug)}/free-agents`, {
      method: 'POST',
      token,
      body: { ...body, accessCode: accessCode ?? undefined },
    }),
  )

export const useWithdrawFreeAgent = () =>
  useTournamentMutation((freeAgentId: string, token) =>
    apiFetch(`/tournaments/free-agents/${freeAgentId}`, { method: 'DELETE', token }),
  )

export const useFormTeam = () =>
  useTournamentMutation(
    (
      { tournamentId, ...body }: { tournamentId: string; name: string; captainId: string; freeAgentIds: string[] },
      token,
    ) => apiFetch(`/tournaments/${tournamentId}/free-agents/team`, { method: 'POST', token, body }),
  )

export const useAddFreeAgents = () =>
  useTournamentMutation(({ teamId, freeAgentIds }: { teamId: string; freeAgentIds: string[] }, token) =>
    apiFetch(`/tournaments/teams/${teamId}/free-agents`, { method: 'POST', token, body: { freeAgentIds } }),
  )

export const useJoinTeam = () =>
  useTournamentMutation(({ code, accountId }: { code: string; accountId: string }, token) =>
    apiFetch<{ ok: true; slug: string }>(`/tournaments/invites/${encodeURIComponent(code)}/join`, {
      method: 'POST',
      token,
      body: { accountId },
    }),
  )

export const useRemoveMember = () =>
  useTournamentMutation((memberId: string, token) =>
    apiFetch(`/tournaments/members/${memberId}`, { method: 'DELETE', token }),
  )

export const useRemoveTeam = () =>
  useTournamentMutation((teamId: string, token) =>
    apiFetch(`/tournaments/teams/${teamId}`, { method: 'DELETE', token }),
  )

export const useReviewTeam = () =>
  useTournamentMutation(
    ({ teamId, decision, note }: { teamId: string; decision: ReviewDecision; note?: string }, token) =>
      apiFetch(`/tournaments/teams/${teamId}/review`, { method: 'POST', token, body: { decision, note } }),
  )

export const useGenerateBracket = () =>
  useTournamentMutation((tournamentId: string, token) =>
    apiFetch(`/tournaments/${tournamentId}/bracket`, { method: 'POST', token }),
  )

export const useRecordResult = () =>
  useTournamentMutation(
    ({ matchId, scoreA, scoreB }: { matchId: string; scoreA: number; scoreB: number }, token) =>
      apiFetch(`/tournaments/matches/${matchId}/result`, { method: 'POST', token, body: { scoreA, scoreB } }),
  )

export function useSyncDiscordMutation() {
  const { getToken } = useAuth()
  return useMutation({
    mutationFn: async () => apiFetch('/users/me/discord/sync', { method: 'POST', token: await getToken() }),
  })
}
