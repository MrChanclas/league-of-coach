import { MatchRow } from '../matches/MatchRow'
import { leagueOfGraphsProfileUrl, opggProfileUrl } from '../../lib/externalProfiles'
import type { AccountCard, MatchParticipantEntry } from '../../types/dashboard'

const RECENT_MATCHES_SHOWN = 10

/** The last games at a glance; the full history lives on OP.GG and League of Graphs. */
export function RecentMatchesCard({
  account,
  matches,
  ddragonVersion,
}: {
  account: AccountCard
  matches: MatchParticipantEntry[]
  ddragonVersion: string | null
}) {
  return (
    <section className="recent-matches" aria-labelledby="recent-matches-title">
      <div className="recent-matches-head">
        <h2 id="recent-matches-title">Últimas partidas</h2>
        <div className="recent-matches-links">
          <span>Historial completo en</span>
          <a href={opggProfileUrl(account)} target="_blank" rel="noopener">
            OP.GG
          </a>
          <a href={leagueOfGraphsProfileUrl(account)} target="_blank" rel="noopener">
            League of Graphs
          </a>
        </div>
      </div>
      {matches.length === 0 ? (
        <p className="matches-empty">Todavía no hay partidas sincronizadas para esta cuenta.</p>
      ) : (
        <div className="matches-panel">
          {matches.slice(0, RECENT_MATCHES_SHOWN).map((entry) => (
            <MatchRow key={entry.id} entry={entry} ddragonVersion={ddragonVersion} showAgo />
          ))}
        </div>
      )}
    </section>
  )
}
