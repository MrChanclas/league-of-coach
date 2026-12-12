import { Suspense, lazy } from 'react'

// Only visitors of /t/<slug> download the tournament page.
const PublicTournamentPage = lazy(() =>
  import('./PublicTournamentPage').then((module) => ({ default: module.PublicTournamentPage })),
)

export function LazyPublicTournamentPage({ slug }: { slug: string }) {
  return (
    <Suspense fallback={null}>
      <PublicTournamentPage slug={slug} />
    </Suspense>
  )
}
