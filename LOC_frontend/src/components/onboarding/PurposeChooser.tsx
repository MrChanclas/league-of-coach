import { useSetAccountPurpose } from '../../hooks/useAccountPurpose'
import { LandingHeader } from '../landing/LandingHeader'
import { ANALYSIS_WAIT_NOTE } from '../../constants'

/** Asked once, right after registering: tournaments only, or the full analysis. */
export function PurposeChooser({ onLogout }: { onLogout: () => void }) {
  const setPurpose = useSetAccountPurpose()

  return (
    <div className="landing">
      <LandingHeader>
        <button type="button" className="landing-link" onClick={onLogout}>
          Cerrar sesión
        </button>
      </LandingHeader>

      <main className="purpose landing-band">
        <p className="landing-eyebrow">UN ÚLTIMO PASO</p>
        <h1>¿Para qué vienes a League of Coach?</h1>

        <div className="purpose-options">
          <section className="purpose-card">
            <h2>Jugar torneos</h2>
            <p>Te inscribes con tu Riot ID y el organizador ve que tu rango calza con el torneo. Tu cuenta queda lista al instante.</p>
            <button
              type="button"
              className="secondary-btn"
              disabled={setPurpose.isPending}
              onClick={() => setPurpose.mutate('tournament')}
            >
              Vengo por los torneos
            </button>
          </section>

          <section className="purpose-card">
            <h2>Analizar mis partidas</h2>
            <p>Lecciones a partir de tus errores, tu Pool Champ y objetivos con lo que te falta para subir.</p>
            <p className="purpose-note">{ANALYSIS_WAIT_NOTE}</p>
            <button
              type="button"
              className="primary-btn"
              disabled={setPurpose.isPending}
              onClick={() => setPurpose.mutate('analysis')}
            >
              Quiero el análisis
            </button>
          </section>
        </div>

        <p className="purpose-footnote">Si eliges torneos, puedes activar el análisis más adelante.</p>
        {setPurpose.error && <p className="tournament-error">{setPurpose.error.message}</p>}
      </main>
    </div>
  )
}
