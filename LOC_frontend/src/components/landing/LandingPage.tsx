import { useEffect, useState } from 'react'
import { CuentaTabPanel } from '../auth/CuentaTabPanel'
import { LegalFooter } from '../shared/LegalFooter'
import { LandingHeader } from './LandingHeader'
import { LANDING_FEATURES, LANDING_STEPS } from '../../constants'

// The sign-in form lives behind these hashes, so "back" returns to the landing.
const LOGIN_HASH = '#entrar'
const REGISTER_HASH = '#registro'

function useLocationHash() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const handleChange = () => {
      setHash(window.location.hash)
      // The form and the landing are different screens: start each at the top.
      if ([LOGIN_HASH, REGISTER_HASH, ''].includes(window.location.hash)) window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', handleChange)
    return () => window.removeEventListener('hashchange', handleChange)
  }, [])
  return hash
}

/** What a signed-out visitor sees: the product first, the sign-in form one click away. */
export function LandingPage() {
  const hash = useLocationHash()

  if (hash === LOGIN_HASH || hash === REGISTER_HASH) {
    return <CuentaTabPanel key={hash} initialMode={hash === REGISTER_HASH ? 'register' : 'login'} />
  }

  return (
    <div className="landing">
      <LandingHeader>
        <a className="landing-link" href={LOGIN_HASH}>
          Iniciar sesión
        </a>
        <a className="secondary-btn landing-btn landing-header-signup" href={REGISTER_HASH}>
          Crear cuenta
        </a>
      </LandingHeader>

      <main>
        <section className="landing-hero landing-band">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow">COACHING PARA LEAGUE OF LEGENDS</p>
            <h1>Deja de adivinar por qué pierdes.</h1>
            <p className="landing-lead">
              Vincula tus cuentas una vez. League of Coach analiza cada partida de tu temporada y te dice qué
              arreglar primero.
            </p>
            <div className="landing-ctas">
              <a className="primary-btn landing-btn" href={REGISTER_HASH}>
                Analiza mi cuenta
              </a>
              <a className="landing-link" href="#ejemplo">
                Ver un ejemplo
              </a>
            </div>
          </div>

          <figure id="ejemplo" className="landing-preview" aria-label="Ejemplo de lo que ves en League of Coach">
            <div className="landing-preview-lesson">
              <div className="landing-card-eyebrow">LECCIÓN PRINCIPAL</div>
              <div className="landing-preview-title">Rota más desde mid</div>
              <div className="landing-preview-sub">Pasó en 9 de tus últimas 15 partidas</div>
            </div>
            <div className="landing-preview-row">
              <div className="landing-preview-card">
                <div className="landing-card-eyebrow">OBJETIVO</div>
                <div className="landing-preview-big">Esmeralda I</div>
                <div className="landing-preview-sub">3 victorias netas por semana</div>
              </div>
              <div className="landing-preview-card">
                <div className="landing-card-eyebrow">POOL · MID</div>
                <ul className="landing-preview-pool">
                  <li>
                    Ahri <span className="landing-good">Sólido</span>
                  </li>
                  <li>
                    Syndra <span className="landing-good">Sólido</span>
                  </li>
                  <li>
                    Yasuo <span className="landing-warn">A mejorar</span>
                  </li>
                </ul>
              </div>
            </div>
            <figcaption>Datos de ejemplo</figcaption>
          </figure>
        </section>

        <section className="landing-section landing-band" aria-labelledby="landing-how">
          <h2 id="landing-how">Cómo funciona</h2>
          <ol className="landing-steps">
            {LANDING_STEPS.map((step, index) => (
              <li key={step.title}>
                <span className="landing-step-number">{String(index + 1).padStart(2, '0')}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="landing-section landing-band landing-band--tinted" aria-labelledby="landing-features">
          <h2 id="landing-features">Tres cosas, bien hechas</h2>
          <div className="landing-features">
            {LANDING_FEATURES.map((feature) => (
              <article key={feature.title} className="landing-feature">
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </article>
            ))}
          </div>
          <p className="landing-note">
            Builds, tier lists y partidas en vivo ya las hacen muy bien OP.GG y League of Graphs. Nosotros nos
            quedamos con una sola pregunta: qué cambiar para subir.
          </p>
        </section>

        <section className="landing-section landing-band landing-tournaments" aria-labelledby="landing-tournaments">
          <div>
            <h2 id="landing-tournaments">Torneos de creadores</h2>
            <p>
              Creadores de contenido de LAS y LAN arman torneos 5v5 con tope de rango. Con tu cuenta de League of
              Coach te inscribes en un clic, y el organizador ve que tu rango calza con el torneo.
            </p>
          </div>
          <figure className="landing-tournament-preview" aria-label="Ejemplo de un torneo">
            <div className="landing-card-eyebrow">TORNEO · LAS</div>
            <div className="landing-preview-title">Copa de la comunidad</div>
            <div className="landing-preview-sub">Hasta Platino · 5v5 · Bo1, final Bo3</div>
            <div className="landing-tournament-count">
              11<span> / 16 equipos</span>
            </div>
            <div className="landing-progress" role="img" aria-label="11 de 16 cupos ocupados">
              <div style={{ width: '69%' }} />
            </div>
            <figcaption>Datos de ejemplo</figcaption>
          </figure>
        </section>

        <section className="landing-band landing-cta-band" aria-labelledby="landing-cta">
          <div className="landing-cta">
            <h2 id="landing-cta">Tu primera lección, en un minuto.</h2>
            <p>Vincula tu Riot ID y te mostramos qué arreglar primero.</p>
            <a className="primary-btn landing-btn" href={REGISTER_HASH}>
              Analiza mi cuenta
            </a>
          </div>
        </section>
      </main>

      <div className="landing-footer landing-band">
        <LegalFooter />
      </div>
    </div>
  )
}
