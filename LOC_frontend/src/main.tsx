import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider } from '@clerk/clerk-react'
import { QueryClientProvider } from '@tanstack/react-query'
import * as Sentry from '@sentry/react'
import './index.css'
import App from './App.tsx'
import { LazyAdminApp } from './components/admin/LazyAdminApp'
import { LazyPublicTournamentPage } from './components/tournaments/LazyPublicTournamentPage'
import { CLERK_PUBLISHABLE_KEY } from './constants/runtime'
import { queryClient } from './lib/queryClient'
import { initSentry } from './lib/sentry'

if (!CLERK_PUBLISHABLE_KEY) {
  throw new Error('Falta la variable de entorno VITE_CLERK_PUBLISHABLE_KEY')
}

initSentry()

// A tab left open across a deploy still points at chunks that no longer exist.
window.addEventListener('vite:preloadError', () => window.location.reload())

// The admin panel has its own login and never touches Clerk.
const isAdminPage = window.location.pathname === '/admin'
// A tournament's public page: /t/<slug>.
const tournamentSlug = window.location.pathname.match(/^\/t\/([^/]+)\/?$/)?.[1]

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<p>Ocurrió un error inesperado. Recarga la página.</p>}>
      {isAdminPage ? (
        <QueryClientProvider client={queryClient}>
          <LazyAdminApp />
        </QueryClientProvider>
      ) : (
        <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY}>
          <QueryClientProvider client={queryClient}>
            {tournamentSlug ? (
              <LazyPublicTournamentPage slug={decodeURIComponent(tournamentSlug)} />
            ) : (
              <App />
            )}
          </QueryClientProvider>
        </ClerkProvider>
      )}
    </Sentry.ErrorBoundary>
  </StrictMode>,
)
