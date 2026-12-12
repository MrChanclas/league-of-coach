import { useState } from 'react'
import { useAuth, useUser } from '@clerk/clerk-react'
import { BracketView } from './BracketView'
import { LegalFooter } from '../shared/LegalFooter'
import {
  ROLE_KEYS,
  ROLE_LABELS,
  TEAM_MAX_PLAYERS,
  TEAM_STATUS_LABELS,
  TOURNAMENT_ENTRY_LABELS,
  TOURNAMENT_STATUS_LABELS,
} from '../../constants'
import { useDashboard, useInternalUser } from '../../hooks/useApiQueries'
import {
  useCreateTeam,
  useJoinTeam,
  usePublicTournament,
  useSignUpFreeAgent,
  useTeamInvite,
} from '../../hooks/useTournaments'
import { formatRank } from '../../lib/hexforge'
import {
  formatRankCap,
  formatSeries,
  formatTournamentDate,
  inviteUrl,
  rememberReturnPath,
} from '../../lib/tournaments'
import type { AccountCard } from '../../types/dashboard'
import type { PublicTournament } from '../../types/tournaments'

function goSignIn() {
  rememberReturnPath(window.location.pathname + window.location.search)
  window.location.assign('/#registro')
}

function AccountSelect({
  accounts,
  value,
  onChange,
}: {
  accounts: AccountCard[]
  value: string
  onChange: (accountId: string) => void
}) {
  return (
    <label className="tournament-field">
      Cuenta con la que juegas
      <select value={value} onChange={(event) => onChange(event.target.value)} required>
        {accounts.map((account) => (
          <option key={account.id} value={account.id}>
            {account.summoner}#{account.tag} ·{' '}
            {account.soloTier === 'Unranked' ? 'Sin rango' : formatRank(account.soloTier, account.soloDivision)}
          </option>
        ))}
      </select>
    </label>
  )
}

/** The signed-in player's accounts on the tournament's server, for the sign-up forms. */
function useServerAccounts(server: string) {
  const { isSignedIn } = useAuth()
  const { user } = useUser()
  const internalUser = useInternalUser(Boolean(isSignedIn), user?.id, user?.fullName ?? 'Coach').data
  const dashboard = useDashboard(internalUser?.id)
  const accounts = (dashboard.data?.accounts ?? []).filter((account) => account.server.toUpperCase() === server)
  return { isSignedIn: Boolean(isSignedIn), isLoading: dashboard.isLoading, accounts }
}

function NeedsAccount({ server }: { server: string }) {
  return (
    <p className="tournament-note">
      Para inscribirte necesitas una cuenta de {server} vinculada en League of Coach.{' '}
      <a href="/#inicio">Vincúlala aquí</a> y vuelve a este link.
    </p>
  )
}

function CreateTeamPanel({ tournament, accessCode }: { tournament: PublicTournament; accessCode: string | null }) {
  const { isSignedIn, isLoading, accounts } = useServerAccounts(tournament.server)
  const createTeam = useCreateTeam()
  const [name, setName] = useState('')
  const [accountId, setAccountId] = useState('')

  if (!isSignedIn || isLoading) return null
  if (accounts.length === 0) return <NeedsAccount server={tournament.server} />

  if (createTeam.data) {
    return (
      <div className="tournament-card tournament-invite-ready">
        <p>
          <strong>Equipo creado.</strong> Comparte este link con tus otros 4 titulares y tu suplente:
        </p>
        <code className="tournament-code">{inviteUrl(tournament.slug, createTeam.data.inviteCode)}</code>
        <a href="/#torneos">Ver mi equipo en League of Coach</a>
      </div>
    )
  }

  return (
    <form
      className="tournament-card tournament-form"
      onSubmit={(event) => {
        event.preventDefault()
        createTeam.mutate({ slug: tournament.slug, name, accountId: accountId || accounts[0].id, accessCode })
      }}
    >
      <h2>Inscribe a tu equipo</h2>
      <label className="tournament-field">
        Nombre del equipo
        <input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={40} required />
      </label>
      <AccountSelect accounts={accounts} value={accountId || accounts[0].id} onChange={setAccountId} />
      {createTeam.error && (
        <p className="tournament-error" role="alert">
          {createTeam.error.message}
        </p>
      )}
      <button type="submit" className="primary-btn" disabled={createTeam.isPending}>
        Crear equipo
      </button>
    </form>
  )
}

function FreeAgentPanel({ tournament, accessCode }: { tournament: PublicTournament; accessCode: string | null }) {
  const { isSignedIn, isLoading, accounts } = useServerAccounts(tournament.server)
  const signUp = useSignUpFreeAgent()
  const [accountId, setAccountId] = useState('')
  const [roles, setRoles] = useState<string[]>([])

  if (!isSignedIn || isLoading) return null
  if (accounts.length === 0) return <NeedsAccount server={tournament.server} />

  if (signUp.isSuccess) {
    return (
      <div className="tournament-card tournament-invite-ready">
        <p>
          <strong>Listo, postulaste como jugador libre.</strong> El organizador te puede sumar a un equipo: lo verás en
          tus torneos.
        </p>
        <a href="/#torneos">Ver mis torneos en League of Coach</a>
      </div>
    )
  }

  return (
    <form
      className="tournament-card tournament-form"
      onSubmit={(event) => {
        event.preventDefault()
        signUp.mutate({ slug: tournament.slug, accountId: accountId || accounts[0].id, roles, accessCode })
      }}
    >
      <h2>Postula como jugador libre</h2>
      <p className="tournament-muted">Sin equipo: el organizador arma equipos con los jugadores libres.</p>
      <AccountSelect accounts={accounts} value={accountId || accounts[0].id} onChange={setAccountId} />
      <fieldset className="tournament-field">
        <legend>Líneas que juegas</legend>
        <div className="tournament-toggle tournament-toggle--wrap">
          {ROLE_KEYS.map((role) => (
            <button
              key={role}
              type="button"
              aria-pressed={roles.includes(role)}
              onClick={() =>
                setRoles((current) => (current.includes(role) ? current.filter((r) => r !== role) : [...current, role]))
              }
            >
              {ROLE_LABELS[role]}
            </button>
          ))}
        </div>
      </fieldset>
      {signUp.error && (
        <p className="tournament-error" role="alert">
          {signUp.error.message}
        </p>
      )}
      <button type="submit" className="primary-btn" disabled={signUp.isPending || roles.length === 0}>
        Postular
      </button>
    </form>
  )
}

function JoinTeamPanel({ code, server }: { code: string; server: string }) {
  const inviteQuery = useTeamInvite(code)
  const { isSignedIn, isLoading, accounts } = useServerAccounts(server)
  const joinTeam = useJoinTeam()
  const [accountId, setAccountId] = useState('')

  if (inviteQuery.isError) return <p className="tournament-error">Este link de invitación no es válido.</p>
  const invite = inviteQuery.data
  if (!invite) return null

  return (
    <section className="tournament-card tournament-form" aria-labelledby="invite-title">
      <h2 id="invite-title">Te invitaron a {invite.name}</h2>
      <p className="tournament-muted">
        {invite.playerCount} de {TEAM_MAX_PLAYERS} jugadores · {TEAM_STATUS_LABELS[invite.status]}
      </p>
      {joinTeam.isSuccess ? (
        <p>
          <strong>Listo, ya estás en el equipo.</strong> <a href="/#torneos">Ver mi equipo</a>
        </p>
      ) : !isSignedIn ? (
        <button type="button" className="primary-btn" onClick={goSignIn}>
          Unirme al equipo
        </button>
      ) : isLoading ? null : accounts.length === 0 ? (
        <NeedsAccount server={server} />
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            joinTeam.mutate({ code, accountId: accountId || accounts[0].id })
          }}
        >
          <AccountSelect accounts={accounts} value={accountId || accounts[0].id} onChange={setAccountId} />
          {joinTeam.error && (
            <p className="tournament-error" role="alert">
              {joinTeam.error.message}
            </p>
          )}
          <button type="submit" className="primary-btn" disabled={joinTeam.isPending}>
            Unirme al equipo
          </button>
        </form>
      )}
    </section>
  )
}

/** /t/:slug — public, so a creator can share it on stream. */
export function PublicTournamentPage({ slug }: { slug: string }) {
  const { isSignedIn } = useAuth()
  const params = new URLSearchParams(window.location.search)
  const inviteCode = params.get('equipo')
  // The private link of an invite-only tournament.
  const accessCode = params.get('acceso')
  const tournamentQuery = usePublicTournament(slug, accessCode)
  const [signUp, setSignUp] = useState<'team' | 'agent' | null>(null)
  // Read once: the page doesn't need to notice registration closing while open.
  const [now] = useState(() => Date.now())

  const tournament = tournamentQuery.data
  const takesTeams =
    tournament?.status === 'open' && new Date(tournament.registrationClosesAt).getTime() > now
  const canSignUp = takesTeams && tournament.canRegister
  const openSignUp = (kind: 'team' | 'agent') => (isSignedIn ? setSignUp(kind) : goSignIn())
  const activeTeams = tournament?.teams.filter((team) => team.status !== 'rejected') ?? []

  return (
    <div className="landing tournament-public">
      <header className="landing-header landing-band">
        <a className="landing-brand" href="/">
          <img src="/loc-mark.svg" alt="" width={30} height={30} />
          <span>League of Coach · Torneos</span>
        </a>
      </header>

      <main className="landing-band">
        {tournamentQuery.isLoading && <p className="tournament-muted">Cargando torneo…</p>}
        {tournamentQuery.isError && (
          <div className="tournament-card">
            <h1>No encontramos este torneo</h1>
            <p className="tournament-muted">Revisa el link o pídeselo de nuevo al organizador.</p>
          </div>
        )}

        {tournament && (
          <>
            <section className="tournament-hero">
              <div className="tournament-hero-copy">
                <p className="tournament-muted">
                  Organiza <strong>{tournament.creatorName}</strong>
                </p>
                <h1>{tournament.name}</h1>
                <div className="tournament-chips">
                  <span>{tournament.server}</span>
                  <span>{formatRankCap(tournament.rankCap)}</span>
                  <span>5v5 · eliminación directa</span>
                  <span>{formatSeries(tournament.bestOf, tournament.finalBestOf)}</span>
                  {tournament.entryMode === 'invite' && <span>{TOURNAMENT_ENTRY_LABELS.invite}</span>}
                  <span>{formatTournamentDate(tournament.startsAt)}</span>
                </div>
                {!inviteCode && canSignUp && !signUp && (
                  <div className="tournament-actions">
                    <button type="button" className="primary-btn landing-btn" onClick={() => openSignUp('team')}>
                      Inscribir mi equipo
                    </button>
                    <button type="button" className="secondary-btn" onClick={() => openSignUp('agent')}>
                      Postular sin equipo
                    </button>
                  </div>
                )}
                {!inviteCode && takesTeams && !tournament.canRegister && (
                  <p className="tournament-muted">
                    Este torneo es por invitación: pídele el link de inscripción al organizador.
                  </p>
                )}
              </div>
              <div className="tournament-counter">
                <div className="tournament-counter-value">
                  {activeTeams.length}
                  <span> / {tournament.maxTeams}</span>
                </div>
                <div className="tournament-eyebrow">EQUIPOS INSCRITOS</div>
                <div
                  className="tournament-progress"
                  role="img"
                  aria-label={`${activeTeams.length} de ${tournament.maxTeams} cupos ocupados`}
                >
                  <div style={{ width: `${Math.min(100, (activeTeams.length / tournament.maxTeams) * 100)}%` }} />
                </div>
                <div className="tournament-muted">
                  {takesTeams
                    ? `Inscripciones hasta el ${formatTournamentDate(tournament.registrationClosesAt)}`
                    : TOURNAMENT_STATUS_LABELS[tournament.status]}
                </div>
              </div>
            </section>

            {inviteCode && takesTeams && <JoinTeamPanel code={inviteCode} server={tournament.server} />}
            {inviteCode && !takesTeams && <p className="tournament-note">Las inscripciones de este torneo ya cerraron.</p>}
            {signUp === 'team' && canSignUp && <CreateTeamPanel tournament={tournament} accessCode={accessCode} />}
            {signUp === 'agent' && canSignUp && <FreeAgentPanel tournament={tournament} accessCode={accessCode} />}

            {tournament.matches.length > 0 && (
              <section aria-labelledby="public-bracket" className="landing-section">
                <h2 id="public-bracket">Bracket</h2>
                <BracketView
                  matches={tournament.matches}
                  teamNames={new Map(tournament.teams.map((team) => [team.id, team.name]))}
                  bestOf={tournament.bestOf}
                  finalBestOf={tournament.finalBestOf}
                />
              </section>
            )}

            <div className="tournament-public-grid">
              {canSignUp && (
                <section aria-labelledby="how-to" className="tournament-how">
                  <h2 id="how-to">Cómo inscribir a tu equipo</h2>
                  <ol>
                    <li>El capitán crea el equipo y recibe un link de invitación.</li>
                    <li>
                      Los otros 4 titulares y el suplente entran con el link y eligen su cuenta. Si ya usan League of
                      Coach, es un clic.
                    </li>
                    <li>El organizador revisa que cada cuenta calce con el tope y aprueba el equipo.</li>
                  </ol>
                  <p className="tournament-muted">
                    ¿Sin equipo? Postula como jugador libre y el organizador te suma a uno.
                  </p>
                  <p className="tournament-note">
                    Ninguna cuenta que vincules puede pasar el tope del torneo. Si tienes más de una, cuenta la más alta.
                  </p>
                </section>
              )}

              <section aria-labelledby="teams-title" className="tournament-teams">
                <h2 id="teams-title">Equipos inscritos</h2>
                {activeTeams.length === 0 ? (
                  <p className="tournament-muted">Todavía no hay equipos. ¡Sé el primero!</p>
                ) : (
                  <div className="tournament-table-wrap">
                    <table className="tournament-table">
                      <thead>
                        <tr>
                          <th scope="col" style={{ width: '40%' }}>Equipo</th>
                          <th scope="col" style={{ width: '30%' }}>Capitán</th>
                          <th scope="col" style={{ width: '30%' }}>Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeTeams.map((team) => (
                          <tr key={team.id}>
                            <th scope="row">{team.name}</th>
                            <td>{team.captainRiotId ?? '—'}</td>
                            <td>
                              <span className={`team-status team-status--${team.status}`}>
                                {TEAM_STATUS_LABELS[team.status]}
                              </span>
                              <span className="verdict-reason">
                                {team.playerCount} de {TEAM_MAX_PLAYERS} jugadores
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>

            {tournament.rules && (
              <section className="tournament-card" aria-labelledby="rules-title">
                <h2 id="rules-title">Reglas</h2>
                <p className="tournament-rules">{tournament.rules}</p>
              </section>
            )}
          </>
        )}
      </main>

      <div className="landing-footer landing-band">
        <LegalFooter />
      </div>
    </div>
  )
}
