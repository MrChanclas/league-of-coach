import { useState } from 'react'
import type { SubmitEvent } from 'react'
import {
  useAdminUserStrikes,
  useAdminUsers,
  useGiveStrikeMutation,
  useRevokeStrikeMutation,
  useSetCreatorMutation,
} from '../../hooks/useAdmin'
import type { AdminStrike, AdminUser, StrikeSeverity } from '../../types/admin'
import { BAN_POINTS, SEVERITY_LABELS, SEVERITY_POINTS, formatAccount, formatDate } from './adminFormat'

export function AdminUsers() {
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const usersQuery = useAdminUsers(search)
  const users = usersQuery.data ?? []

  const handleSearch = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSearch(draft.trim())
  }

  return (
    <section className="admin-section">
      <form className="admin-search" onSubmit={handleSearch}>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Buscar por nombre, correo o invocador"
          aria-label="Buscar usuarios"
        />
        <button type="submit" className="secondary-btn">
          Buscar
        </button>
      </form>

      {usersQuery.isLoading && <p className="admin-muted">Cargando usuarios…</p>}
      {usersQuery.isError && <p className="admin-error">{usersQuery.error.message}</p>}
      {usersQuery.isSuccess && users.length === 0 && <p className="empty-state">No hay usuarios que coincidan.</p>}

      {users.map((user) => (
        <UserCard key={user.id} user={user} />
      ))}
    </section>
  )
}

function UserCard({ user }: { user: AdminUser }) {
  const [isOpen, setIsOpen] = useState(false)
  const setCreator = useSetCreatorMutation()
  const isCreator = Boolean(user.creatorApprovedAt)

  const handleToggleCreator = () => {
    const question = isCreator
      ? `¿Quitarle a ${user.name} el permiso de crear torneos? Sus torneos ya creados siguen.`
      : `¿Aprobar a ${user.name} como creador? Podrá crear torneos.`
    if (window.confirm(question)) setCreator.mutate({ userId: user.id, approved: !isCreator })
  }

  return (
    <article className="admin-card">
      <header className="admin-card-head">
        <strong>{user.name}</strong>
        {user.banned && <span className="admin-badge admin-badge--sanctioned">Fuera de torneos</span>}
        {isCreator && <span className="admin-badge">Creador</span>}
      </header>
      <p className="admin-muted">
        {user.email}
        {user.discordUsername && ` · Discord: ${user.discordUsername}`} · registrado el {formatDate(user.createdAt)}
      </p>
      {user.accounts.length > 0 ? (
        <ul className="admin-list">
          {user.accounts.map((account) => (
            <li key={account.id}>{formatAccount(account)}</li>
          ))}
        </ul>
      ) : (
        <p className="admin-muted">Sin cuentas de Riot vinculadas.</p>
      )}
      <div className="admin-actions">
        <span className={user.banned ? 'admin-error' : 'admin-muted'}>
          {user.activePoints} {user.activePoints === 1 ? 'strike vigente' : 'strikes vigentes'}
          {user.banned && user.bannedUntil && ` · hasta ${formatDate(user.bannedUntil)}`}
        </span>
        <button type="button" className="secondary-btn" disabled={setCreator.isPending} onClick={handleToggleCreator}>
          {isCreator ? 'Quitar creador' : 'Aprobar como creador'}
        </button>
        <button type="button" className="secondary-btn" onClick={() => setIsOpen((open) => !open)}>
          {isOpen ? 'Ocultar strikes' : 'Strikes'}
        </button>
      </div>
      {setCreator.error && <p className="admin-error">{setCreator.error.message}</p>}
      {isOpen && (
        <>
          <GiveStrikeForm user={user} />
          <StrikeHistory userId={user.id} />
        </>
      )}
    </article>
  )
}

function StrikeHistory({ userId }: { userId: string }) {
  const strikesQuery = useAdminUserStrikes(userId)
  const revokeMutation = useRevokeStrikeMutation()
  const strikes = strikesQuery.data ?? []

  const handleRevoke = (strike: AdminStrike) => {
    if (!window.confirm(`¿Anular este strike ${SEVERITY_LABELS[strike.severity].toLowerCase()}? Dejará de contar.`)) return
    revokeMutation.mutate(strike.id)
  }

  if (strikesQuery.isLoading) return <p className="admin-muted">Cargando historial…</p>
  if (strikes.length === 0) return <p className="admin-muted">Sin strikes.</p>

  return (
    <ul className="admin-strikes">
      {strikes.map((strike) => {
        return (
          <li key={strike.id} className={strike.active ? '' : 'admin-strike--inactive'}>
            <span>
              <strong>
                {SEVERITY_LABELS[strike.severity]} ({strike.points})
              </strong>{' '}
              · {formatDate(strike.createdAt)} · {strike.reason}
            </span>
            <span className="admin-muted">
              {strike.revokedAt
                ? `Anulado el ${formatDate(strike.revokedAt)}`
                : strike.active
                  ? `Vence el ${formatDate(strike.expiresAt)}`
                  : `Venció el ${formatDate(strike.expiresAt)}`}
            </span>
            {strike.active && (
              <button
                type="button"
                className="secondary-btn"
                disabled={revokeMutation.isPending}
                onClick={() => handleRevoke(strike)}
              >
                Anular
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

const SEVERITIES: StrikeSeverity[] = ['leve', 'moderado', 'grave']

function GiveStrikeForm({ user }: { user: AdminUser }) {
  const giveStrike = useGiveStrikeMutation()
  const [severity, setSeverity] = useState<StrikeSeverity>('leve')
  const [reason, setReason] = useState('')

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const pointsAfter = user.activePoints + SEVERITY_POINTS[severity]
    const warning =
      pointsAfter >= BAN_POINTS && !user.banned
        ? ` Llega a ${pointsAfter} puntos y queda fuera de torneos.`
        : ''
    if (!window.confirm(`¿Dar un strike ${SEVERITY_LABELS[severity].toLowerCase()} a ${user.name}?${warning}`)) return
    giveStrike.mutate({ userId: user.id, severity, reason }, { onSuccess: () => setReason('') })
  }

  return (
    <form className="admin-search" onSubmit={handleSubmit}>
      <select
        value={severity}
        onChange={(event) => setSeverity(event.target.value as StrikeSeverity)}
        aria-label="Gravedad del strike"
      >
        {SEVERITIES.map((option) => (
          <option key={option} value={option}>
            {SEVERITY_LABELS[option]} ({SEVERITY_POINTS[option]})
          </option>
        ))}
      </select>
      <input
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Motivo (el usuario lo verá)"
        aria-label="Motivo del strike"
        minLength={3}
        maxLength={500}
        required
      />
      <button type="submit" className="secondary-btn" disabled={giveStrike.isPending}>
        Dar strike
      </button>
      {giveStrike.error && <p className="admin-error">{giveStrike.error.message}</p>}
    </form>
  )
}
