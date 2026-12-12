import type { AdminAccountSummary, StrikeSeverity } from '../../types/admin'

const DATE = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatDate = (value: string) => DATE.format(new Date(value))

export const SEVERITY_LABELS: Record<StrikeSeverity, string> = {
  leve: 'Leve',
  moderado: 'Moderado',
  grave: 'Grave',
}

export const SEVERITY_POINTS: Record<StrikeSeverity, number> = { leve: 1, moderado: 2, grave: 3 }

// Mirrors BAN_POINTS in the backend's moderation.constants.ts.
export const BAN_POINTS = 3

export function formatAccount(account: AdminAccountSummary) {
  const rank =
    account.soloTier && account.soloTier !== 'Unranked'
      ? `${account.soloTier} ${account.soloDivision} · ${account.soloLp} LP`
      : 'Sin rango'
  return `${account.summoner}#${account.tag} (${account.server}) · ${rank}`
}
