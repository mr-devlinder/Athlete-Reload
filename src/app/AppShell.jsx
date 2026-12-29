import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { Suspense } from 'react'
import { GuidedTour } from '../components/onboarding/GuidedTour'
import { AppErrorBoundary } from '../components/ui/AppErrorBoundary'
import { getRoutePreset } from '../lib/motionPresets'
import { AppScreen } from './AppScreens'
import { NavigationBar } from './navigation/NavigationBar'
import { TopBar } from './navigation/TopBar'

const statusMessages = {
  error: 'Your latest information could not be refreshed. You may be seeing an older version.',
  loading: 'Refreshing…',
  offline: 'You appear to be offline. Showing what was last loaded.',
}

export function AppShell({ app }) {
  const reduceMotion = useReducedMotion()
  const { activeView, dataStatus } = app
  const status = statusMessages[dataStatus]

  return (
    <div className="dashboard-shell">
      <NavigationBar activeView={activeView} onSelect={app.selectNavigationView} />
      <div className="dashboard-main">
        <TopBar
          athleteName={app.athleteDisplayName}
          isMenuOpen={app.isAccountMenuOpen}
          onMenuOpenChange={app.setIsAccountMenuOpen}
          onSettings={() => { app.setIsAccountMenuOpen(false); app.selectNavigationView('Settings') }}
          onSignOut={app.requestSignOut}
          onThemeChange={(theme) => app.updateDisplayPreference('theme', theme)}
          theme={app.displayPreferences.theme}
        />
        <div className="page-content">
          {status && (
            <div className={`data-status ${dataStatus}`} role={dataStatus === 'error' ? 'alert' : 'status'}>
              <span>{status}</span>
              {dataStatus === 'error' && <button className="secondary-button compact-action" onClick={() => window.location.reload()} type="button">Retry</button>}
            </div>
          )}
          <AnimatePresence initial={false} mode="popLayout">
            <m.div className="destination-route" key={activeView} {...getRoutePreset(app.previousActiveViewRef.current, activeView, reduceMotion)}>
              <AppErrorBoundary feature={`view-${activeView.toLowerCase()}`}>
                <Suspense fallback={<div className="page-skeleton" role="status">Loading…</div>}>
                  <AppScreen app={app} />
                </Suspense>
              </AppErrorBoundary>
            </m.div>
          </AnimatePresence>
        </div>
      </div>
      {app.onboardingTour && <GuidedTour onBack={app.rewindOnboardingTour} onFinish={app.finishOnboardingTour} onNext={app.advanceOnboardingTour} phase={app.onboardingTour} />}
    </div>
  )
}
