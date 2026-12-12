import { useEffect, useRef, useState } from 'react'
import { useUser } from '@clerk/clerk-react'
import { CreateTournamentForm } from './CreateTournamentForm'
import { DiscordLinkCard } from './DiscordLinkCard'
import { TournamentManageView } from './TournamentManageView'
import { ROLE_LABELS, TEAM_STATUS_LABELS, TOURNAMENT_ENTRY_LABELS, TOURNAMENT_STATUS_LABELS } from '../../constants'
import {
  useMyTournaments,
  useOpenTournaments,
  useRemoveMember,
  useRemoveTeam,
  useStanding,
  useSyncDiscordMutation,
  useWithdrawFreeAgent,
} from '../../hooks/useTournaments'
import {
  accessUrl,
  formatRankCap,
  formatSeries,
  formatTournamentDate,
  inviteUrl,
  tournamentUrl,
} from '../../lib/tournaments'
import type { AccountCard } from '../../types/dashboard'
import type { MyFreeAgentEntry, MyTeam } from '../../types/tournaments'

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className="secondary-btn"
      onClick={() =>
        void navigator.clipboard.writeText(text).then(
          () => setCopied(true),
          () => window.prompt('Copia este link:', text),
        )
      }
    >
      {copied ? 'Copiado' : label}
    </button>
  )
}

function FreeAgentCard({ entry }: { entry: MyFreeAgentEntry }) {
  const withdraw = useWithdrawFreeAgent()
  return (
    <article className="tournament-card">
      <div className="tournament-card-head">
        <h3>Sin equipo</h3>
        <span className="team-status team-status--pending">Jugador libre</span>
      </div>
      <a className="tournament-link" href={tournamentUrl(entry.tournament.slug)}>
        {entry.tournament.name}
      </a>
      <p className="tournament-muted">
        {entry.riotId} · {entry.roles.map((role) => ROLE_LABELS[role] ?? role).join(', ')}
      </p>
      <p className="tournament-muted">El organizador te puede sumar a un equipo. Si encuentras uno, únete con su link.</p>
      {entry.tournament.status === 'open' && (
        <div className="tournament-actions">
          <button
            type="button"
            className="tournament-text-btn"
            disabled={withdraw.isPending}
            onClick={() => {
              if (window.confirm(`¿Retirar tu postulación a ${entry.tournament.name}?`)) withdraw.mutate(entry.id)
            }}
          >
            Retirarme
          </button>
        </div>
      )}
      {withdraw.error && (
        <p className="tournament-error" role="alert">
          {withdraw.error.message}
        </p>
      )}
    </article>
  )
}

function MyTeamCard({ team }: { team: MyTeam }) {
  const removeMember = useRemoveMember()
  const removeTeam = useRemoveTeam()
  const isOpen = team.tournament.status === 'open'
  const error = removeMember.error ?? removeTeam.error

  return (
    <article className="tournament-card">
      <div className="tournament-card-head">
        <h3>{team.name}</h3>
        <span className={`team-status team-status--${team.status}`}>{TEAM_STATUS_LABELS[team.status]}</span>
      </div>
      <a className="tournament-link" href={tournamentUrl(team.tournament.slug)}>
        {team.tournament.name} · {team.tournament.server} · {formatTournamentDate(team.tournament.startsAt)}
      </a>
      {team.reviewNote && <p className="tournament-note">El organizador pide: {team.reviewNote}</p>}
      <ul className="tournament-members">
        {team.members.map((member) => (
          <li key={member.id}>
            {member.riotId}
            {member.isCaptain && <span className="tournament-muted"> · capitán</span>}
            {member.isMe && <span className="tournament-muted"> · tú</span>}
            {isOpen && team.isCaptain && !member.isCaptain && (
              <button
                type="button"
                className="tournament-text-btn"
                disabled={removeMember.isPending}
                onClick={() => {
                  if (window.confirm(`¿Sacar a ${member.riotId} del equipo?`)) removeMember.mutate(member.id)
                }}
              >
                Sacar
              </button>
            )}
          </li>
        ))}
      </ul>
      {isOpen && (
        <div className="tournament-actions">
          {team.inviteCode && (
            <CopyButton text={inviteUrl(team.tournament.slug, team.inviteCode)} label="Copiar link de invitación" />
          )}
          {team.isCaptain ? (
            <button
              type="button"
              className="tournament-text-btn"
              disabled={removeTeam.isPending}
              onClick={() => {
                if (window.confirm(`¿Borrar ${team.name} del torneo?`)) removeTeam.mutate(team.id)
              }}
            >
              Borrar equipo
            </button>
          ) : (
            <button
              type="button"
              className="tournament-text-btn"
              disabled={removeMember.isPending}
              onClick={() => {
                if (window.confirm(`¿Salir de ${team.name}?`)) removeMember.mutate(team.memberId)
              }}
            >
              Salir del equipo
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="tournament-error" role="alert">
          {error.message}
        </p>
      )}
    </article>
  )
}

/**
 * Clerk knows about a Discord account linked or removed before the backend
 * does: the backend copies it from Clerk once per visit to this tab.
 */
function useDiscordSync() {
  const { mutate } = useSyncDiscordMutation()
  const hasSynced = useRef(false)
  useEffect(() => {
    if (hasSynced.current) return
    hasSynced.current = true
    mutate()
  }, [mutate])
}

/** The Torneos tab: the creator's tournaments, the player's teams and what's open. */
export function TournamentsTabPanel({ userAccounts }: { userAccounts: AccountCard[] }) {
  const { user } = useUser()
  const standing = useStanding(true).data
  const mineQuery = useMyTournaments(true)
  const openQuery = useOpenTournaments()
  const [view, setView] = useState<{ kind: 'list' } | { kind: 'create' } | { kind: 'manage'; id: string }>({
    kind: 'list',
  })
  const discordUsername =
    user?.externalAccounts.find((account) => account.provider === 'discord')?.username ?? null
  useDiscordSync()

  if (view.kind === 'create') {
    return (
      <CreateTournamentForm onDone={() => setView({ kind: 'list' })} />
    )
  }
  if (view.kind === 'manage') {
    return <TournamentManageView tournamentId={view.id} onBack={() => setView({ kind: 'list' })} />
  }

  const mine = mineQuery.data
  const hasLinkedAccount = userAccounts.some((account) => ['LAS', 'LAN'].includes(account.server.toUpperCase()))

  return (
    <div className="view-content tournaments">
      <div className="page-head">
        <div>
          <div className="page-head-eyebrow">TORNEOS 5V5 · LAS Y LAN</div>
          <h1>Torneos</h1>
          <p>Torneos de creadores de contenido, con tope de rango verificado con tus cuentas vinculadas.</p>
        </div>
        {mine?.isCreator && (
          <button type="button" className="primary-btn" onClick={() => setView({ kind: 'create' })}>
            Crear torneo
          </button>
        )}
      </div>

      {standing?.banned && (
        <p className="tournament-error" role="alert">
          Tienes {standing.activePoints} puntos de strikes vigentes y no puedes crear ni inscribirte en torneos
          {standing.bannedUntil ? ` hasta el ${formatTournamentDate(standing.bannedUntil)}` : ''}.
          {standing.strikes[0] && ` Último motivo: ${standing.strikes[0].reason}`}
        </p>
      )}

      {mineQuery.error && <p className="tournament-error">{mineQuery.error.message}</p>}

      {mine?.isCreator && (
        <section aria-labelledby="my-tournaments">
          <h2 id="my-tournaments" className="tournament-section-title">
            Tus torneos
          </h2>
          {mine.created.length === 0 ? (
            <p className="tournament-muted">Todavía no creas ninguno.</p>
          ) : (
            <div className="tournament-grid">
              {mine.created.map((tournament) => (
                <article key={tournament.id} className="tournament-card">
                  <div className="tournament-card-head">
                    <h3>{tournament.name}</h3>
                    <span className="tournament-muted">{TOURNAMENT_STATUS_LABELS[tournament.status]}</span>
                  </div>
                  <div className="tournament-chips">
                    <span>{tournament.server}</span>
                    <span>{formatRankCap(tournament.rankCap)}</span>
                    <span>{formatSeries(tournament.bestOf, tournament.finalBestOf)}</span>
                    <span>{TOURNAMENT_ENTRY_LABELS[tournament.entryMode]}</span>
                    <span>{formatTournamentDate(tournament.startsAt)}</span>
                  </div>
                  <p className="tournament-muted">
                    {tournament.teamCounts.approved} aprobados · {tournament.teamCounts.pending} por revisar · cupos{' '}
                    {tournament.maxTeams}
                  </p>
                  <div className="tournament-actions">
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => setView({ kind: 'manage', id: tournament.id })}
                    >
                      {tournament.status === 'open' ? 'Revisar equipos' : 'Ver bracket'}
                    </button>
                    {tournament.accessCode ? (
                      <CopyButton text={accessUrl(tournament.slug, tournament.accessCode)} label="Copiar link privado" />
                    ) : (
                      <CopyButton text={tournamentUrl(tournament.slug)} label="Copiar link" />
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="my-teams">
        <h2 id="my-teams" className="tournament-section-title">
          Tus equipos
        </h2>
        {!hasLinkedAccount && (
          <p className="tournament-note">Para jugar torneos necesitas una cuenta de LAS o LAN vinculada en Inicio.</p>
        )}
        {mine && mine.teams.length === 0 && mine.freeAgent.length === 0 ? (
          <p className="tournament-muted">
            No estás en ningún equipo. Elige un torneo abierto, pídele a tu capitán el link de invitación o postula
            sin equipo.
          </p>
        ) : (
          <div className="tournament-grid">
            {mine?.teams.map((team) => (
              <MyTeamCard key={team.id} team={team} />
            ))}
            {mine?.freeAgent.map((entry) => (
              <FreeAgentCard key={entry.id} entry={entry} />
            ))}
          </div>
        )}
        <DiscordLinkCard discordUsername={discordUsername} />
      </section>

      <section aria-labelledby="open-tournaments">
        <h2 id="open-tournaments" className="tournament-section-title">
          Inscripciones abiertas
        </h2>
        {openQuery.data && openQuery.data.length === 0 && (
          <p className="tournament-muted">No hay torneos con inscripciones abiertas por ahora.</p>
        )}
        <div className="tournament-grid">
          {openQuery.data?.map((tournament) => (
            <a key={tournament.slug} className="tournament-card tournament-card--link" href={tournamentUrl(tournament.slug)}>
              <h3>{tournament.name}</h3>
              <span className="tournament-muted">Organiza {tournament.creatorName}</span>
              <div className="tournament-chips">
                <span>{tournament.server}</span>
                <span>{formatRankCap(tournament.rankCap)}</span>
                <span>
                  {tournament.teamCount} / {tournament.maxTeams} equipos
                </span>
              </div>
              <span className="tournament-muted">Inicio: {formatTournamentDate(tournament.startsAt)}</span>
            </a>
          ))}
        </div>
      </section>

      {mine && !mine.isCreator && (
        <p className="tournament-muted">
          ¿Haces contenido de League y quieres organizar torneos? Escríbenos por Discord a captainchala.
        </p>
      )}
    </div>
  )
}
