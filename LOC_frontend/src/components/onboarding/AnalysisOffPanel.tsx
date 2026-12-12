import { ANALYSIS_WAIT_NOTE } from '../../constants'
import { useAnalysisLock, useSetAccountPurpose } from '../../hooks/useAccountPurpose'

const UNTIL = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long' })

/** What a tournament user sees in place of the analysis tabs. */
export function AnalysisOffPanel({ onGoToTournaments }: { onGoToTournaments: () => void }) {
  const lockQuery = useAnalysisLock(true)
  const setPurpose = useSetAccountPurpose()
  const lock = lockQuery.data?.lock

  return (
    <div className="view-content">
      <section className="tournament-card analysis-off">
        <p className="landing-eyebrow">MODO TORNEO</p>
        <h2>El análisis está apagado</h2>
        <p>Tu cuenta solo se revisa cuando te inscribes en un torneo. Activa el análisis para tener lecciones, Pool Champ y objetivos con tus partidas.</p>
        <p className="purpose-note">{ANALYSIS_WAIT_NOTE}</p>
        {lock && (
          <p className="analysis-off-lock">
            Podrás activarlo cuando termine «{lock.tournament}» (a más tardar el {UNTIL.format(new Date(lock.until))}).
          </p>
        )}
        <div className="tournament-actions">
          <button
            type="button"
            className="primary-btn"
            disabled={lockQuery.isLoading || Boolean(lock) || setPurpose.isPending}
            onClick={() => setPurpose.mutate('analysis')}
          >
            Activar análisis
          </button>
          <button type="button" className="secondary-btn" onClick={onGoToTournaments}>
            Ver torneos
          </button>
        </div>
        {setPurpose.error && <p className="tournament-error">{setPurpose.error.message}</p>}
      </section>
    </div>
  )
}
