import { useAuth } from '@clerk/clerk-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../lib/api'
import { queryKeys } from '../constants'
import type { AccountPurpose, AnalysisLock, AuthUser } from '../types/dashboard'

/** The tournament that keeps a tournament user from turning the analysis on, if any. */
export function useAnalysisLock(enabled: boolean) {
  const { getToken } = useAuth()
  return useQuery({
    queryKey: queryKeys.analysisLock(),
    queryFn: async () =>
      apiFetch<{ lock: AnalysisLock | null }>('/users/me/analysis-lock', { token: await getToken() }),
    enabled,
  })
}

export function useSetAccountPurpose() {
  const { getToken } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (purpose: AccountPurpose) =>
      apiFetch<{ accountPurpose: AccountPurpose }>('/users/me/purpose', {
        method: 'PUT',
        token: await getToken(),
        body: { purpose },
      }),
    // Patched in place: refetching /users/me would log a new sign-in.
    onSuccess: ({ accountPurpose }) =>
      queryClient.setQueriesData<AuthUser>({ queryKey: ['internalUser'] }, (user) =>
        user ? { ...user, accountPurpose } : user,
      ),
  })
}
