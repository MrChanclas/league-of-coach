import { Suspense, lazy, useState } from 'react'
import { AccountSearchModal } from '../accounts/AccountSearchModal'
import { AccountTabPanel } from '../accounts/AccountTabPanel'
import { LandingPage } from '../landing/LandingPage'
import { DashboardHeader } from './DashboardHeader'
import { DashboardSidebar } from './DashboardSidebar'
import { MobileTabBar } from './MobileTabBar'
import { StrikeAlert } from './StrikeAlert'
import { TwitchLiveBanner } from './TwitchLiveBanner'
import { GoalFormModal } from '../goals/GoalFormModal'
import { FirstStepsChecklist } from '../onboarding/FirstStepsChecklist'
import { AnalysisOffPanel } from '../onboarding/AnalysisOffPanel'
import { OnboardingTour } from '../onboarding/OnboardingTour'
import { PurposeChooser } from '../onboarding/PurposeChooser'
import { LegalFooter } from '../shared/LegalFooter'

import type {
  GoalPrefill,
  PoolSlotKey,
  TabKey,
} from '../../types/dashboard'
import type { DashboardScreenProps } from '../../types/components'

// Every tab past the home loads on demand, so opening the app doesn't download them all.
const GoalsTabPanel = lazy(() => import('../goals/GoalsTabPanel').then((module) => ({ default: module.GoalsTabPanel })))
const LearningTabPanel = lazy(() =>
  import('../learning/LearningTabPanel').then((module) => ({ default: module.LearningTabPanel })),
)
const PoolChampTabPanel = lazy(() =>
  import('../poolchamp/PoolChampTabPanel').then((module) => ({ default: module.PoolChampTabPanel })),
)
const TournamentsTabPanel = lazy(() =>
  import('../tournaments/TournamentsTabPanel').then((module) => ({ default: module.TournamentsTabPanel })),
)

export function DashboardScreen({
  isCreatingAccount,
  onDeleteUser,
  isSignedIn,
  userDisplayName,
  userDisplayEmail,
  activeTab,
  userAccounts,
  currentAccountId,
  activeAccount,
  goalsByAccount,
  status,
  isLoadingDashboard,
  accountForm,
  matches,
  statsSummary,
  homeStatsSummary,
  streak,
  lanes,
  weeklyActivity,
  rankHistory,
  lessons,
  behaviorFlags,
  ddragonVersion,
  timeRange,
  isSyncing,
  lastSyncedLabel,
  championRoster,
  poolView,
  poolRecommendation,
  isPoolRecommendationLoading,
  isSavingPool,
  onSavePool,
  onAddPoolOutsider,
  onboardingCompletedAt,
  accountPurpose,
  onCompleteOnboarding,
  onTimeRangeChange,
  onTabChange,
  onLogout,
  onSetCurrentAccountId,
  onAccountFieldChange,
  onCreateAccount,
  onDeleteAccount,
  onSyncMatches,
  onCreateGoal,
  onDeleteGoal,
}: DashboardScreenProps) {
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false)
  // undefined = modal cerrado; null = abierto sin pre-llenado; GoalPrefill =
  // abierto con tipo/campos ya completados desde un error detectado.
  const [goalModalPrefill, setGoalModalPrefill] = useState<GoalPrefill | null | undefined>(undefined)
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false)
  const [selectedLessonIndex, setSelectedLessonIndex] = useState<number | null>(null)

  // Solo se evalúa una vez que poolView resolvió, para no mostrar un flash de
  // "bloqueado" mientras carga a una cuenta que sí tiene pool armado.
  const hasPool = poolView !== undefined && Boolean(poolView.pool)
  // Tournament users have no match history: every analysis tab is off.
  const tournamentMode = accountPurpose === 'tournament'
  const lockedTabs: TabKey[] = tournamentMode
    ? ['aprendizaje', 'pool-champ', 'objetivos']
    : poolView !== undefined && !hasPool
      ? ['aprendizaje', 'objetivos']
      : []
  const panelTab = tournamentMode && activeTab !== 'torneos' ? null : activeTab

  const handleOpenLesson = (index: number) => {
    setSelectedLessonIndex(index)
    onTabChange('aprendizaje')
  }

  const handleOpenChampionLesson = (championKey: string, role: PoolSlotKey) => {
    const index = lessons.findIndex(
      (lesson) => lesson.kind === 'champion' && lesson.championKey === championKey && lesson.championRole === role,
    )
    if (index >= 0) handleOpenLesson(index)
  }

  // Se auto-abre una sola vez, apenas se confirma que el usuario nunca
  // completó/saltó el onboarding. Comparar contra el último valor visto (en
  // vez de un ref) para ajustar el estado durante el render, no en un efecto.
  const [lastSeenOnboardingFlag, setLastSeenOnboardingFlag] = useState(onboardingCompletedAt)
  if (onboardingCompletedAt !== lastSeenOnboardingFlag) {
    setLastSeenOnboardingFlag(onboardingCompletedAt)
    // The tour shows the analysis, which tournament users don't have.
    if (onboardingCompletedAt === null && !tournamentMode) setIsOnboardingOpen(true)
  }

  const handleCloseOnboarding = () => {
    setIsOnboardingOpen(false)
    onCompleteOnboarding()
  }

  const handleReplayOnboarding = () => {
    setIsOnboardingOpen(true)
  }

  const handleOpenAccountModal = () => {
    onTabChange('inicio')
    setIsAccountModalOpen(true)
  }

  const navMeta = {
    aprendizaje: lessons.length,
    'pool-champ': poolView?.entries.length ?? 0,
    objetivos: goalsByAccount.length,
  }

  // Estado real, no el paso del tour — ver handoff_loc/04-onboarding.md.
  // "Leer tu primera lección" no puede exigir lessons.length > 0: un jugador
  // sin nada que corregir nunca tiene lecciones y ese paso quedaría
  // trabado para siempre. Una vez que hay partidas cargadas, el motor de
  // lecciones ya corrió sobre ellas — haya encontrado algo o no, el paso
  // está resuelto.
  const checklistCompleted = [
    userAccounts.length > 0,
    (statsSummary?.gamesPlayed ?? 0) > 0,
    hasPool,
    lessons.length > 0 || (statsSummary?.gamesPlayed ?? 0) > 0,
    goalsByAccount.length > 0,
  ]

  if (!isSignedIn) {
    return <LandingPage />
  }

  if (accountPurpose === null) {
    return <PurposeChooser onLogout={onLogout} />
  }

  return (
    <div className="forge-shell">
      <DashboardSidebar
        userDisplayName={userDisplayName}
        userDisplayEmail={userDisplayEmail}
        activeTab={activeTab}
        onTabChange={onTabChange}
        onLogout={onLogout}
        userAccounts={userAccounts}
        currentAccountId={currentAccountId}
        onSetCurrentAccountId={onSetCurrentAccountId}
        onOpenAccountModal={handleOpenAccountModal}
        onReplayOnboarding={handleReplayOnboarding}
        navMeta={navMeta}
        lockedTabs={lockedTabs}
      />

      <main className="forge-main">
        <DashboardHeader
          canSync={!tournamentMode}
          userAccounts={userAccounts}
          currentAccountId={currentAccountId}
          activeAccount={activeAccount}
          onSetCurrentAccountId={onSetCurrentAccountId}
          onOpenAccountModal={handleOpenAccountModal}
          onDeleteAccount={onDeleteAccount}
          onSyncMatches={onSyncMatches}
          isSyncing={isSyncing}
          lastSyncedLabel={lastSyncedLabel}
          userDisplayName={userDisplayName}
          userDisplayEmail={userDisplayEmail}
          onLogout={onLogout}
          onReplayOnboarding={handleReplayOnboarding}
        />

        <TwitchLiveBanner />

        <StrikeAlert isSignedIn={isSignedIn} onOpenDetail={() => onTabChange('torneos')} />

        {status && <p className="dashboard-status">{status}</p>}
        {isLoadingDashboard && <p className="dashboard-status">Cargando dashboard…</p>}

        <Suspense fallback={<p className="dashboard-status">Cargando…</p>}>
        {panelTab === null && <AnalysisOffPanel onGoToTournaments={() => onTabChange('torneos')} />}
        {panelTab === 'inicio' && (
          <AccountTabPanel
            onOpenAccountModal={handleOpenAccountModal}
            activeAccount={activeAccount}
            ddragonVersion={ddragonVersion}
            statsSummary={statsSummary}
            homeStatsSummary={homeStatsSummary}
            streak={streak}
            lanes={lanes}
            rankHistory={rankHistory}
            weeklyActivity={weeklyActivity}
            goalsByAccount={goalsByAccount}
            lessons={lessons}
            matches={matches}
            timeRange={timeRange}
            checklistCompleted={checklistCompleted}
            championRoster={championRoster}
            hasChampionPool={hasPool}
            poolView={poolView}
            onTimeRangeChange={onTimeRangeChange}
            onGoToGoals={() => onTabChange('objetivos')}
            onGoToLearning={() => onTabChange('aprendizaje')}
            onGoToPoolChamp={() => onTabChange('pool-champ')}
            onOpenGoalModal={() => setGoalModalPrefill(null)}
            onOpenLesson={handleOpenLesson}
          />
        )}

        {panelTab === 'aprendizaje' && (
          <LearningTabPanel
            activeAccount={activeAccount}
            lessons={lessons}
            behaviorFlags={behaviorFlags}
            gamesAnalyzed={statsSummary?.gamesPlayed ?? 0}
            ddragonVersion={ddragonVersion}
            overallStats={statsSummary}
            matches={matches}
            selectedIndex={selectedLessonIndex}
            onSelectIndex={setSelectedLessonIndex}
            hasPool={hasPool}
            poolView={poolView}
            championRoster={championRoster}
            onGoToPoolChamp={() => onTabChange('pool-champ')}
            onCreateGoalFromFlag={setGoalModalPrefill}
          />
        )}

        {panelTab === 'pool-champ' && (
          <PoolChampTabPanel
            activeAccount={activeAccount}
            poolView={poolView}
            roster={championRoster}
            ddragonVersion={ddragonVersion}
            lessons={lessons}
            recommendation={poolRecommendation}
            isRecommendationLoading={isPoolRecommendationLoading}
            isSavingPool={isSavingPool}
            onSavePool={onSavePool}
            onAddOutsider={onAddPoolOutsider}
            onOpenChampionLesson={handleOpenChampionLesson}
            onGoToAccounts={() => onTabChange('inicio')}
          />
        )}

        {panelTab === 'torneos' && <TournamentsTabPanel userAccounts={userAccounts} />}

        {panelTab === 'objetivos' && (
          <GoalsTabPanel
            goalsByAccount={goalsByAccount}
            behaviorFlagsCount={behaviorFlags.length}
            hasPool={hasPool}
            onOpenGoalModal={() => setGoalModalPrefill(null)}
            onDeleteGoal={onDeleteGoal}
            onGoToHome={() => onTabChange('inicio')}
            onGoToLearning={() => onTabChange('aprendizaje')}
            onGoToPoolChamp={() => onTabChange('pool-champ')}
          />
        )}
        </Suspense>

        <LegalFooter onDeleteUser={onDeleteUser} />
      </main>

      <AccountSearchModal
        isOpen={isAccountModalOpen}
        accountForm={accountForm}
        status={status}
        isSubmitting={isCreatingAccount}
        onClose={() => setIsAccountModalOpen(false)}
        onAccountFieldChange={onAccountFieldChange}
        onCreateAccount={onCreateAccount}
      />

      <GoalFormModal
        isOpen={goalModalPrefill !== undefined}
        accountId={activeAccount?.id ?? ''}
        status={status}
        prefill={goalModalPrefill ?? null}
        onClose={() => setGoalModalPrefill(undefined)}
        onSubmit={onCreateGoal}
      />

      {!tournamentMode && <FirstStepsChecklist completed={checklistCompleted} />}

      {isOnboardingOpen && (
        <OnboardingTour
          onClose={handleCloseOnboarding}
          onLoadMatches={() => {
            onTabChange('inicio')
            onSyncMatches()
          }}
        />
      )}

      <MobileTabBar activeTab={activeTab} onTabChange={onTabChange} lockedTabs={lockedTabs} />
    </div>
  )
}
