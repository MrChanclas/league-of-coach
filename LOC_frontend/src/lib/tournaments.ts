import { formatTier } from './hexforge'

const DATE_TIME = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeStyle: 'short' })

export function formatTournamentDate(iso: string) {
  return DATE_TIME.format(new Date(iso))
}

export function formatRankCap(rankCap: string | null) {
  return rankCap ? `Hasta ${formatTier(rankCap)}` : 'Sin tope'
}

export function tournamentUrl(slug: string) {
  return `${window.location.origin}/t/${encodeURIComponent(slug)}`
}

export function inviteUrl(slug: string, code: string) {
  return `${tournamentUrl(slug)}?equipo=${encodeURIComponent(code)}`
}

/** The private link of an invite-only tournament. */
export function accessUrl(slug: string, code: string) {
  return `${tournamentUrl(slug)}?acceso=${encodeURIComponent(code)}`
}

/** "Bo1 · final Bo3", or just "Bo3" when the final plays like the rest. */
export function formatSeries(bestOf: number, finalBestOf: number) {
  return bestOf === finalBestOf ? `Bo${bestOf}` : `Bo${bestOf} · final Bo${finalBestOf}`
}

/** Every score that ends a best-of-N series, side A's wins first: Bo3 → 2-0, 2-1, 0-2, 1-2. */
export function seriesOutcomes(bestOf: number): [number, number][] {
  const needed = Math.ceil(bestOf / 2)
  const losses = Array.from({ length: needed }, (_, games) => games)
  return [
    ...losses.map((games): [number, number] => [needed, games]),
    ...losses.map((games): [number, number] => [games, needed]),
  ]
}

/** "Final", "Semifinal", "Cuartos" or "Ronda 1", counting back from the last round. */
export function roundLabel(round: number, totalRounds: number) {
  const fromEnd = totalRounds - round
  if (fromEnd === 0) return 'Final'
  if (fromEnd === 1) return 'Semifinal'
  if (fromEnd === 2) return 'Cuartos'
  return `Ronda ${round}`
}

// Where to come back after signing in, e.g. a tournament's page. Storage can
// be blocked: then the player simply lands on the app's home.
const RETURN_TO_KEY = 'loc:return-to'

export function rememberReturnPath(path: string) {
  try {
    sessionStorage.setItem(RETURN_TO_KEY, path)
  } catch {
    // Not remembered.
  }
}

export function takeReturnPath(): string | null {
  try {
    const path = sessionStorage.getItem(RETURN_TO_KEY)
    sessionStorage.removeItem(RETURN_TO_KEY)
    // Only paths inside this site, never a full URL.
    return path?.startsWith('/') && !path.startsWith('//') ? path : null
  } catch {
    return null
  }
}
