import { roundLabel, seriesOutcomes } from '../../lib/tournaments'
import type { BracketMatch } from '../../types/tournaments'

type BracketViewProps = {
  matches: BracketMatch[]
  teamNames: Map<string, string>
  bestOf: number
  finalBestOf: number
  // Only the creator gets this: it lets them record each series' score.
  onRecordResult?: (matchId: string, scoreA: number, scoreB: number) => void
  isSaving?: boolean
}

/** Single-elimination bracket, one column per round. */
export function BracketView({ matches, teamNames, bestOf, finalBestOf, onRecordResult, isSaving }: BracketViewProps) {
  const totalRounds = Math.max(0, ...matches.map((match) => match.round))
  const rounds = Array.from({ length: totalRounds }, (_, index) => index + 1)

  const side = (match: BracketMatch, teamId: string | null, score: number | null) => {
    if (!teamId) {
      return <span className="bracket-team bracket-team--empty">{match.round === 1 ? 'Pasa directo' : 'Por definir'}</span>
    }
    const isWinner = match.winnerId === teamId
    return (
      <span
        className={`bracket-team${isWinner ? ' bracket-team--winner' : ''}${match.winnerId && !isWinner ? ' bracket-team--out' : ''}`}
      >
        <span className="bracket-team-name">
          {teamNames.get(teamId) ?? 'Equipo'}
          {isWinner && <span className="visually-hidden"> (ganador)</span>}
        </span>
        {score !== null && <span className="bracket-score">{score}</span>}
      </span>
    )
  }

  const resultPicker = (match: BracketMatch) => {
    if (!onRecordResult || !match.teamAId || !match.teamBId) return null
    const nameA = teamNames.get(match.teamAId) ?? 'Equipo A'
    const nameB = teamNames.get(match.teamBId) ?? 'Equipo B'
    const current = match.scoreA === null || match.scoreB === null ? '' : `${match.scoreA}-${match.scoreB}`
    return (
      <select
        className="bracket-result"
        aria-label={`Resultado de ${nameA} contra ${nameB}`}
        value={current}
        disabled={isSaving}
        onChange={(event) => {
          const [scoreA, scoreB] = event.target.value.split('-').map(Number)
          onRecordResult(match.id, scoreA, scoreB)
        }}
      >
        <option value="" disabled>
          Anotar resultado…
        </option>
        {seriesOutcomes(match.round === totalRounds ? finalBestOf : bestOf).map(([scoreA, scoreB]) => (
          <option key={`${scoreA}-${scoreB}`} value={`${scoreA}-${scoreB}`}>
            Gana {scoreA > scoreB ? nameA : nameB} {Math.max(scoreA, scoreB)}-{Math.min(scoreA, scoreB)}
          </option>
        ))}
      </select>
    )
  }

  return (
    <div className="bracket" role="list" aria-label="Bracket">
      {rounds.map((round) => (
        <div key={round} className="bracket-round" role="listitem">
          <h3 className="bracket-round-title">
            {roundLabel(round, totalRounds)} · Bo{round === totalRounds ? finalBestOf : bestOf}
          </h3>
          <div className="bracket-round-matches">
            {matches
              .filter((match) => match.round === round)
              .map((match) => (
                <div key={match.id} className="bracket-match">
                  {side(match, match.teamAId, match.scoreA)}
                  {side(match, match.teamBId, match.scoreB)}
                  {resultPicker(match)}
                </div>
              ))}
          </div>
        </div>
      ))}
    </div>
  )
}
