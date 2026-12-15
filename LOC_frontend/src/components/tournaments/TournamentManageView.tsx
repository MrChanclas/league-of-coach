import { useState } from 'react'
import { BracketView } from './BracketView'
import {
  MIN_BRACKET_TEAMS,
  ROLE_LABELS,
  TEAM_MAX_PLAYERS,
  TEAM_MIN_PLAYERS,
  TEAM_STATUS_LABELS,
  TOURNAMENT_ENTRY_LABELS,
  TOURNAMENT_STATUS_LABELS,
  VERDICT_LABELS,
} from '../../constants'
import {
  useAddFreeAgents,
  useDeleteTournament,
  useFormTeam,
  useGenerateBracket,
  usePublicTournament,
  useRecordResult,
  useRemoveMember,
  useRemoveTeam,
  useReviewTeam,
  useTournamentReview,
  useWithdrawFreeAgent,
} from '../../hooks/useTournaments'
import { formatRank } from '../../lib/hexforge'
import { accessUrl, formatRankCap, formatSeries, tournamentUrl } from '../../lib/tournaments'
import type { ReviewDecision, ReviewFreeAgent, ReviewPlayer, ReviewTeam } from '../../types/tournaments'

const VERDICT_ORDER = { fail: 0, suspect: 1, review: 2, notice: 3, ok: 4 } as const

/** Rank, level, games, winrate and the eligibility check: one player's row in the review tables. */
function PlayerCheckCells({ player, children }: { player: ReviewPlayer | ReviewFreeAgent; children?: React.ReactNode }) {
  return (
    <>
      {/* data-label: the column name, shown beside each value when phones stack the row. */}
      <td data-label="Rango">
        {player.soloTier === 'Unranked' ? 'Sin rango' : formatRank(player.soloTier, player.soloDivision)}
      </td>
      <td data-label="Nivel" className="num">
        {player.summonerLevel}
      </td>
      <td data-label="Partidas" className="num">
        {player.soloGames}
      </td>
      <td data-label="Winrate" className="num">
        {player.soloWinrate === null ? '—' : `${Math.round(player.soloWinrate * 100)}%`}
      </td>
      <td className="player-check-verdict">
        <span className={`verdict verdict--${player.eligibility.verdict}`}>{VERDICT_LABELS[player.eligibility.verdict]}</span>
        {player.eligibility.reasons.map((reason) => (
          <span key={reason} className="verdict-reason">
            {reason}
          </span>
        ))}
        {children}
      </td>
    </>
  )
}

function FreeAgentsSection({
  tournamentId,
  freeAgents,
  teams,
}: {
  tournamentId: string
  freeAgents: ReviewFreeAgent[]
  teams: ReviewTeam[]
}) {
  const formTeam = useFormTeam()
  const addFreeAgents = useAddFreeAgents()
  const withdraw = useWithdrawFreeAgent()
  const [selected, setSelected] = useState<string[]>([])
  const [name, setName] = useState('')
  const [captainId, setCaptainId] = useState('')
  const [teamId, setTeamId] = useState('')
  const error = formTeam.error ?? addFreeAgents.error ?? withdraw.error

  const picked = freeAgents.filter((agent) => selected.includes(agent.id))
  const captain = picked.find((agent) => agent.id === captainId) ?? picked[0]
  const teamsWithRoom = teams.filter(
    (team) => team.status !== 'rejected' && team.players.length + picked.length <= TEAM_MAX_PLAYERS,
  )
  const reset = () => {
    setSelected([])
    setName('')
    setCaptainId('')
    setTeamId('')
  }

  return (
    <section className="tournament-card" aria-labelledby="free-agents-title">
      <div className="tournament-card-head">
        <h2 id="free-agents-title">Jugadores libres</h2>
        <span className="tournament-muted">{freeAgents.length} sin equipo</span>
      </div>
      {freeAgents.length === 0 ? (
        <p className="tournament-muted">Nadie ha postulado sin equipo todavía.</p>
      ) : (
        <div className="tournament-table-wrap">
          <table className="tournament-table tournament-table--review">
            <thead>
              <tr>
                <th scope="col" style={{ width: '5%' }}>
                  <span className="visually-hidden">Elegir</span>
                </th>
                <th scope="col" style={{ width: '22%' }}>Jugador</th>
                <th scope="col" style={{ width: '14%' }}>Líneas</th>
                <th scope="col" style={{ width: '12%' }}>Rango</th>
                <th scope="col" style={{ width: '7%' }} className="num">Nivel</th>
                <th scope="col" style={{ width: '9%' }} className="num">Partidas</th>
                <th scope="col" style={{ width: '8%' }} className="num">Winrate</th>
                <th scope="col" style={{ width: '23%' }}>Verificación</th>
              </tr>
            </thead>
            <tbody>
              {freeAgents.map((agent) => (
                <tr key={agent.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Elegir a ${agent.riotId}`}
                      checked={selected.includes(agent.id)}
                      onChange={(event) =>
                        setSelected((current) =>
                          event.target.checked ? [...current, agent.id] : current.filter((id) => id !== agent.id),
                        )
                      }
                    />
                  </td>
                  <th scope="row">
                    {agent.riotId}
                    {agent.discord && <span className="verdict-reason">Discord: {agent.discord}</span>}
                  </th>
                  <td data-label="Líneas">{agent.roles.map((role) => ROLE_LABELS[role] ?? role).join(', ')}</td>
                  <PlayerCheckCells player={agent}>
                    <button
                      type="button"
                      className="tournament-text-btn"
                      disabled={withdraw.isPending}
                      onClick={() => {
                        if (window.confirm(`¿Descartar a ${agent.riotId}?`)) withdraw.mutate(agent.id)
                      }}
                    >
                      Descartar
                    </button>
                  </PlayerCheckCells>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {picked.length > 0 && captain && (
        <div className="tournament-form-grid">
          <form
            className="tournament-form"
            onSubmit={(event) => {
              event.preventDefault()
              formTeam.mutate(
                { tournamentId, name, captainId: captain.id, freeAgentIds: selected },
                { onSuccess: reset },
              )
            }}
          >
            <h3>Armar un equipo nuevo</h3>
            <label className="tournament-field">
              Nombre del equipo
              <input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={40} required />
            </label>
            <label className="tournament-field">
              Capitán
              <select value={captain.id} onChange={(event) => setCaptainId(event.target.value)}>
                {picked.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.riotId}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="primary-btn"
              disabled={formTeam.isPending || picked.length > TEAM_MAX_PLAYERS}
            >
              Crear equipo con {picked.length} {picked.length === 1 ? 'jugador' : 'jugadores'}
            </button>
            {picked.length < TEAM_MIN_PLAYERS && (
              <p className="tournament-muted">Con menos de {TEAM_MIN_PLAYERS}, el capitán invita al resto con su link.</p>
            )}
          </form>

          <form
            className="tournament-form"
            onSubmit={(event) => {
              event.preventDefault()
              addFreeAgents.mutate({ teamId, freeAgentIds: selected }, { onSuccess: reset })
            }}
          >
            <h3>Sumar a un equipo</h3>
            <label className="tournament-field">
              Equipo
              <select value={teamId} onChange={(event) => setTeamId(event.target.value)} required>
                <option value="" disabled>
                  {teamsWithRoom.length === 0 ? 'Ningún equipo tiene cupos' : 'Elige un equipo'}
                </option>
                {teamsWithRoom.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name} · {team.players.length} de {TEAM_MAX_PLAYERS}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="secondary-btn" disabled={addFreeAgents.isPending || !teamId}>
              Sumar
            </button>
          </form>
        </div>
      )}
      {error && (
        <p className="tournament-error" role="alert">
          {error.message}
        </p>
      )}
    </section>
  )
}

function TeamReview({ team, isOpen }: { team: ReviewTeam; isOpen: boolean }) {
  const reviewTeam = useReviewTeam()
  const removeMember = useRemoveMember()
  const removeTeam = useRemoveTeam()
  const [note, setNote] = useState('')
  const error = reviewTeam.error ?? removeMember.error ?? removeTeam.error

  const decide = (decision: ReviewDecision) =>
    reviewTeam.mutate({ teamId: team.id, decision, note: decision === 'approve' ? undefined : note })

  return (
    <section className="tournament-card" aria-labelledby={`team-${team.id}`}>
      <div className="tournament-card-head">
        <h2 id={`team-${team.id}`}>{team.name}</h2>
        <span className="tournament-muted">
          {TEAM_STATUS_LABELS[team.status]} · {team.players.length} jugadores
          {team.captainDiscord && ` · Discord del capitán: ${team.captainDiscord}`}
        </span>
      </div>
      {team.reviewNote && <p className="tournament-note">Les pediste: {team.reviewNote}</p>}

      <div className="tournament-table-wrap">
        <table className="tournament-table tournament-table--review">
          <thead>
            <tr>
              <th scope="col" style={{ width: '24%' }}>Jugador</th>
              <th scope="col" style={{ width: '15%' }}>Rango</th>
              <th scope="col" style={{ width: '9%' }} className="num">Nivel</th>
              <th scope="col" style={{ width: '11%' }} className="num">Partidas</th>
              <th scope="col" style={{ width: '10%' }} className="num">Winrate</th>
              <th scope="col" style={{ width: '31%' }}>Verificación</th>
            </tr>
          </thead>
          <tbody>
            {team.players.map((player) => (
              <tr key={player.id}>
                <th scope="row">
                  {player.riotId}
                  {player.isCaptain && <span className="tournament-muted"> · capitán</span>}
                </th>
                <PlayerCheckCells player={player}>
                  {isOpen && !player.isCaptain && player.eligibility.verdict !== 'ok' && (
                    <button
                      type="button"
                      className="tournament-text-btn"
                      disabled={removeMember.isPending}
                      onClick={() => {
                        if (window.confirm(`¿Sacar a ${player.riotId} del equipo?`)) removeMember.mutate(player.id)
                      }}
                    >
                      Sacar del equipo
                    </button>
                  )}
                </PlayerCheckCells>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isOpen && (
        <div className="tournament-review-actions">
          <label className="tournament-field">
            Mensaje para el equipo (si pides cambios o lo rechazas)
            <input value={note} maxLength={300} onChange={(event) => setNote(event.target.value)} />
          </label>
          <div className="tournament-actions">
            <button
              type="button"
              className="primary-btn"
              disabled={reviewTeam.isPending || team.players.length < TEAM_MIN_PLAYERS || team.status === 'approved'}
              onClick={() => decide('approve')}
            >
              {team.verdict === 'ok' || team.verdict === 'notice' ? 'Aprobar equipo' : 'Aprobar de todas formas'}
            </button>
            <button type="button" className="secondary-btn" disabled={reviewTeam.isPending} onClick={() => decide('changes')}>
              Pedir cambios
            </button>
            <button type="button" className="tournament-danger-btn" disabled={reviewTeam.isPending} onClick={() => decide('reject')}>
              Rechazar
            </button>
            <button
              type="button"
              className="tournament-text-btn"
              disabled={removeTeam.isPending}
              onClick={() => {
                if (window.confirm(`¿Borrar el equipo ${team.name} del torneo?`)) removeTeam.mutate(team.id)
              }}
            >
              Borrar equipo
            </button>
          </div>
          {team.players.length < TEAM_MIN_PLAYERS && (
            <p className="tournament-muted">Le faltan jugadores: hacen falta al menos {TEAM_MIN_PLAYERS} para aprobarlo.</p>
          )}
        </div>
      )}
      {error && (
        <p className="tournament-error" role="alert">
          {error.message}
        </p>
      )}
    </section>
  )
}

/** The creator's view of one tournament: each team's check, then the bracket. */
export function TournamentManageView({ tournamentId, onBack }: { tournamentId: string; onBack: () => void }) {
  const reviewQuery = useTournamentReview(tournamentId)
  const slug = reviewQuery.data?.tournament.slug
  const publicQuery = usePublicTournament(slug ?? '')
  const generateBracket = useGenerateBracket()
  const recordResult = useRecordResult()
  const deleteTournament = useDeleteTournament()

  if (reviewQuery.isLoading) return <p className="dashboard-status">Cargando torneo…</p>
  if (reviewQuery.isError || !reviewQuery.data) {
    return <p className="dashboard-status">{reviewQuery.error?.message ?? 'No se pudo cargar el torneo.'}</p>
  }

  const { tournament, teams, freeAgents } = reviewQuery.data
  const isOpen = tournament.status === 'open'
  const approved = teams.filter((team) => team.status === 'approved').length
  const toReview = teams
    .filter((team) => team.status === 'pending')
    .sort((a, b) => VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict])
  const others = teams.filter((team) => team.status !== 'pending')
  const teamNames = new Map(teams.map((team) => [team.id, team.name]))
  const actionError = generateBracket.error ?? recordResult.error ?? deleteTournament.error

  return (
    <div className="view-content tournaments">
      <button type="button" className="detail-back" onClick={onBack}>
        ← Torneos
      </button>
      <div className="page-head">
        <div>
          <div className="page-head-eyebrow">
            {tournament.server} · {formatRankCap(tournament.rankCap).toUpperCase()} ·{' '}
            {formatSeries(tournament.bestOf, tournament.finalBestOf).toUpperCase()} ·{' '}
            {TOURNAMENT_ENTRY_LABELS[tournament.entryMode].toUpperCase()} ·{' '}
            {TOURNAMENT_STATUS_LABELS[tournament.status].toUpperCase()}
          </div>
          <h1>{tournament.name}</h1>
          <a href={tournamentUrl(tournament.slug)} target="_blank" rel="noopener" className="tournament-link">
            {tournamentUrl(tournament.slug)}
          </a>
        </div>
        <div className="tournament-chips">
          <span>{approved} aprobados</span>
          <span>{toReview.length} por revisar</span>
          <span>
            {teams.filter((team) => team.status !== 'rejected').length} / {tournament.maxTeams} cupos
          </span>
        </div>
      </div>

      {actionError && (
        <p className="tournament-error" role="alert">
          {actionError.message}
        </p>
      )}

      {isOpen && tournament.accessCode && (
        <div className="tournament-card">
          <div className="tournament-eyebrow">LINK PRIVADO DE INSCRIPCIÓN</div>
          <p className="tournament-muted">
            El torneo es por invitación: solo quien abra este link puede inscribir un equipo o postular sin equipo.
          </p>
          <code className="tournament-code">{accessUrl(tournament.slug, tournament.accessCode)}</code>
          <div className="tournament-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => void navigator.clipboard?.writeText(accessUrl(tournament.slug, tournament.accessCode!))}
            >
              Copiar link
            </button>
          </div>
        </div>
      )}

      {isOpen ? (
        <>
          <div className="tournament-card tournament-bracket-cta">
            <p>
              Cuando cierres las inscripciones, genera el bracket: entran los equipos aprobados, en orden al azar. Los que
              sigan en revisión quedan fuera. Hacen falta al menos {MIN_BRACKET_TEAMS} equipos aprobados.
            </p>
            <div className="tournament-actions">
              <button
                type="button"
                className="primary-btn"
                disabled={approved < MIN_BRACKET_TEAMS || generateBracket.isPending}
                onClick={() => {
                  if (window.confirm(`¿Generar el bracket con ${approved} equipos? Después ya no se aceptan equipos.`)) {
                    generateBracket.mutate(tournament.id)
                  }
                }}
              >
                Generar bracket
              </button>
              <button
                type="button"
                className="tournament-danger-btn"
                disabled={deleteTournament.isPending}
                onClick={() => {
                  if (window.confirm(`¿Borrar ${tournament.name}? Se borran también sus equipos.`)) {
                    deleteTournament.mutate(tournament.id, { onSuccess: onBack })
                  }
                }}
              >
                Borrar torneo
              </button>
            </div>
          </div>

          <FreeAgentsSection tournamentId={tournament.id} freeAgents={freeAgents} teams={teams} />

          <h2 className="tournament-section-title">Por revisar</h2>
          {toReview.length === 0 ? (
            <p className="tournament-muted">No hay equipos esperando revisión.</p>
          ) : (
            toReview.map((team) => <TeamReview key={team.id} team={team} isOpen />)
          )}

          {others.length > 0 && (
            <>
              <h2 className="tournament-section-title">Aprobados y rechazados</h2>
              {others.map((team) => (
                <TeamReview key={team.id} team={team} isOpen />
              ))}
            </>
          )}
        </>
      ) : (
        <section aria-labelledby="bracket-title">
          <h2 id="bracket-title" className="tournament-section-title">
            Bracket
          </h2>
          <p className="tournament-muted">Anota el resultado de cada serie para que el ganador avance.</p>
          {publicQuery.data && (
            <BracketView
              matches={publicQuery.data.matches}
              teamNames={teamNames}
              bestOf={tournament.bestOf}
              finalBestOf={tournament.finalBestOf}
              isSaving={recordResult.isPending}
              onRecordResult={(matchId, scoreA, scoreB) => recordResult.mutate({ matchId, scoreA, scoreB })}
            />
          )}
        </section>
      )}
    </div>
  )
}
