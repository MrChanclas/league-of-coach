import { useState } from 'react'
import {
  TOURNAMENT_ENTRY_LABELS,
  TOURNAMENT_RANK_CAPS,
  TOURNAMENT_SERIES,
  TOURNAMENT_SERVERS,
  TOURNAMENT_TEAM_SIZES,
} from '../../constants'
import { useCreateTournament } from '../../hooks/useTournaments'
import { formatRankCap, formatSeries, formatTournamentDate, tournamentUrl } from '../../lib/tournaments'
import type { EntryMode, TournamentServer } from '../../types/tournaments'

const DEFAULT_RULES = 'Elección de lado por moneda.'

/** A row of pressed/unpressed buttons for picking one option. */
function Toggle<T extends string | number>({
  legend,
  options,
  value,
  onChange,
  label = String,
}: {
  legend: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
  label?: (option: T) => string
}) {
  return (
    <fieldset className="tournament-field">
      <legend>{legend}</legend>
      <div className="tournament-toggle">
        {options.map((option) => (
          <button key={option} type="button" aria-pressed={value === option} onClick={() => onChange(option)}>
            {label(option)}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** The creator's form: once published, the tournament gets its public page. */
export function CreateTournamentForm({ onDone }: { onDone: () => void }) {
  const createTournament = useCreateTournament()
  const [name, setName] = useState('')
  const [server, setServer] = useState<TournamentServer>('LAS')
  const [rankCap, setRankCap] = useState<string | null>('PLATINUM')
  const [maxTeams, setMaxTeams] = useState<number>(16)
  // datetime-local values, in the creator's own time zone.
  const [registrationClosesAt, setRegistrationClosesAt] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [rules, setRules] = useState(DEFAULT_RULES)
  const [entryMode, setEntryMode] = useState<EntryMode>('open')
  const [bestOf, setBestOf] = useState(1)
  const [finalBestOf, setFinalBestOf] = useState(3)

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    createTournament.mutate(
      {
        name,
        server,
        rankCap,
        maxTeams,
        registrationClosesAt: new Date(registrationClosesAt).toISOString(),
        startsAt: new Date(startsAt).toISOString(),
        rules,
        entryMode,
        bestOf,
        finalBestOf,
      },
      { onSuccess: onDone },
    )
  }

  return (
    <div className="view-content tournaments">
      <div className="page-head">
        <div>
          <div className="page-head-eyebrow">NUEVO TORNEO</div>
          <h1>Arma tu torneo 5v5</h1>
        </div>
        <button type="button" className="secondary-btn" onClick={() => onDone()}>
          Cancelar
        </button>
      </div>

      <div className="tournament-create">
        <form className="tournament-card tournament-form" onSubmit={handleSubmit}>
          <label className="tournament-field">
            Nombre del torneo
            <input value={name} onChange={(event) => setName(event.target.value)} minLength={3} maxLength={60} required />
          </label>

          <div className="tournament-form-grid">
            <Toggle legend="Servidor" options={TOURNAMENT_SERVERS} value={server} onChange={setServer} />

            <Toggle
              legend="Inscripción"
              options={['open', 'invite'] as const}
              value={entryMode}
              onChange={setEntryMode}
              label={(mode) => TOURNAMENT_ENTRY_LABELS[mode]}
            />

            <label className="tournament-field">
              Tope de rango (Solo/Duo)
              <select
                value={rankCap ?? ''}
                onChange={(event) => setRankCap(event.target.value || null)}
              >
                {TOURNAMENT_RANK_CAPS.map((cap) => (
                  <option key={cap ?? 'none'} value={cap ?? ''}>
                    {formatRankCap(cap)}
                  </option>
                ))}
              </select>
            </label>

            <Toggle legend="Cupos (equipos)" options={TOURNAMENT_TEAM_SIZES} value={maxTeams} onChange={setMaxTeams} />

            <div className="tournament-field">
              Formato
              <span className="tournament-static">Eliminación directa</span>
            </div>

            <Toggle
              legend="Series"
              options={TOURNAMENT_SERIES}
              value={bestOf}
              onChange={setBestOf}
              label={(games) => `Bo${games}`}
            />

            <Toggle
              legend="Final"
              options={TOURNAMENT_SERIES}
              value={finalBestOf}
              onChange={setFinalBestOf}
              label={(games) => `Bo${games}`}
            />

            <label className="tournament-field">
              Cierre de inscripciones
              <input
                type="datetime-local"
                value={registrationClosesAt}
                onChange={(event) => setRegistrationClosesAt(event.target.value)}
                required
              />
            </label>

            <label className="tournament-field">
              Inicio del torneo
              <input
                type="datetime-local"
                value={startsAt}
                min={registrationClosesAt || undefined}
                onChange={(event) => setStartsAt(event.target.value)}
                required
              />
            </label>
          </div>

          <label className="tournament-field">
            Reglas
            <textarea rows={3} maxLength={2000} value={rules} onChange={(event) => setRules(event.target.value)} />
          </label>

          <div className="tournament-note">
            {entryMode === 'open'
              ? 'Abierto: aparece en la lista de torneos y cualquiera que cumpla el tope puede inscribir un equipo o postular como jugador libre.'
              : 'Por invitación: no aparece en la lista. Al publicarlo recibes un link privado y solo quien lo tenga puede inscribirse.'}{' '}
            Nadie con una cuenta vinculada sobre el tope puede entrar; tú apruebas cada equipo.
          </div>

          {createTournament.error && (
            <p className="tournament-error" role="alert">
              {createTournament.error.message}
            </p>
          )}

          <button type="submit" className="primary-btn tournament-submit" disabled={createTournament.isPending}>
            {createTournament.isPending ? 'Publicando…' : 'Publicar torneo'}
          </button>
        </form>

        <aside className="tournament-card tournament-preview" aria-label="Vista previa">
          <div className="tournament-eyebrow">ASÍ SE VERÁ</div>
          <div className="tournament-preview-name">{name || 'Tu torneo'}</div>
          <div className="tournament-chips">
            <span>{server}</span>
            <span>{formatRankCap(rankCap)}</span>
            <span>5v5 · {maxTeams} equipos</span>
            <span>{formatSeries(bestOf, finalBestOf)}</span>
            <span>{TOURNAMENT_ENTRY_LABELS[entryMode]}</span>
          </div>
          {startsAt && <div className="tournament-muted">Inicio: {formatTournamentDate(new Date(startsAt).toISOString())}</div>}
          <div className="tournament-muted">El link para compartir queda así: {tournamentUrl('nombre-del-torneo')}</div>
        </aside>
      </div>
    </div>
  )
}
