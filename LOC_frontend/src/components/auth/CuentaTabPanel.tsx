import { LegalFooter } from '../shared/LegalFooter'
import { useState } from 'react'
import { useAuthFlow } from '../../hooks/useAuthFlow'
import { FeedbackModal } from '../feedback/FeedbackModal'
import { LandingHeader } from '../landing/LandingHeader'
import { LANDING_FEATURES } from '../../constants'
import {
  AuthLoadingStep,
  ForgotRequestStep,
  ForgotResetStep,
  LoginStep,
  RegisterStep,
  VerifyEmailStep,
} from './AuthSteps'
import type { AuthMode } from '../../types/auth'
import type { AuthStepProps } from '../../types/components'

function AuthStepContent({ flow }: AuthStepProps) {
  if (!flow.isUserLoaded) return <AuthLoadingStep />
  if (flow.authView === 'forgot-request') return <ForgotRequestStep flow={flow} />
  if (flow.authView === 'forgot-reset') return <ForgotResetStep flow={flow} />
  if (flow.pendingVerification) return <VerifyEmailStep flow={flow} />
  if (flow.authMode === 'login') return <LoginStep flow={flow} />
  return <RegisterStep flow={flow} />
}

export function CuentaTabPanel({ initialMode = 'login' }: { initialMode?: AuthMode }) {
  const flow = useAuthFlow(initialMode)
  const [feedbackOpen, setFeedbackOpen] = useState(false)

  const showTabs = flow.isUserLoaded && flow.authView === 'form' && !flow.pendingVerification

  return (
    <div className="landing auth-shell">
      <LandingHeader>
        <a className="landing-link" href="#">
          ← Volver al inicio
        </a>
      </LandingHeader>

      <main className="auth-landing landing-band">
        <section className="auth-form-panel">
          <div className="auth-form-header">
            {showTabs ? (
              <div className="auth-tabs">
                <button
                  type="button"
                  className={flow.authMode === 'login' ? 'auth-tab-btn active' : 'auth-tab-btn'}
                  onClick={() => flow.handleModeChange('login')}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  className={flow.authMode === 'register' ? 'auth-tab-btn active' : 'auth-tab-btn'}
                  onClick={() => flow.handleModeChange('register')}
                >
                  Crear cuenta
                </button>
              </div>
            ) : (
              <div />
            )}
          </div>

          <AuthStepContent flow={flow} />

          <p className="auth-legal-note">
            Al continuar aceptas los <a href="/terminos/" target="_blank" rel="noopener">Términos</a> y la{' '}
            <a href="/privacidad/" target="_blank" rel="noopener">Política de privacidad</a>.
          </p>
        </section>

        <aside className="auth-landing-aside" aria-labelledby="auth-landing-aside">
          <p id="auth-landing-aside" className="landing-eyebrow">
            LO QUE TE ESPERA ADENTRO
          </p>
          <ul>
            {LANDING_FEATURES.map((feature) => (
              <li key={feature.title}>
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </li>
            ))}
          </ul>
        </aside>
      </main>

      <div className="landing-footer landing-band">
        <LegalFooter />
      </div>

      {/* Fijo en la esquina (no al pie del formulario) para que se vea sin hacer scroll. */}
      {!feedbackOpen && (
        <button type="button" className="feedback-fab" onClick={() => setFeedbackOpen(true)}>
          <span className="feedback-fab-icon" aria-hidden="true">💬</span>
          <span>¿Algo que mejorar? Danos tu feedback</span>
        </button>
      )}

      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  )
}
