import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { Suspense, useCallback } from 'react'
import { GuidedTour } from '../components/onboarding/GuidedTour'
import { UpdateNote } from '../components/ui/UpdateNote'
import { AppErrorBoundary } from '../components/ui/AppErrorBoundary'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { getRoutePreset } from '../lib/motionPresets'
import { AppScreen } from './AppScreens'
import { AccountControls } from './navigation/AccountControls'
import { NavigationBar } from './navigation/NavigationBar'
import { TopBar } from './navigation/TopBar'

const statusMessages = {
  error: 'Your latest information could not be refreshed. You may be seeing an older version.',
  loading: 'Refreshing…',
  offline: 'You appear to be offline. Showing what was last loaded.',
}

export function AppShell({ app }) {
  const reduceMotion = useReducedMotion()
  const isWide = useMediaQuery('(min-width: 761px)')
  const { activeView, dataStatus } = app
  const status = statusMessages[dataStatus]
  const { setDayUpdate } = app
  const closeUpdate = useCallback(() => setDayUpdate(null), [setDayUpdate])

  return (
    <div className="dashboard-shell">
      <NavigationBar activeView={activeView} onSelect={app.selectNavigationView}>
        {isWide && <AccountControls app={app} placement="right-end" />}
      </NavigationBar>
      <div className="dashboard-main">
        <TopBar>{!isWide && <AccountControls app={app} placement="bottom-end" />}</TopBar>
        <div className="page-content">
          {status && (
            <div className={`data-status ${dataStatus}`} role={dataStatus === 'error' ? 'alert' : 'status'}>
              <span>{status}</span>
              {dataStatus === 'error' && <button className="secondary-button compact-action" onClick={() => window.location.reload()} type="button">Retry</button>}
            </div>
          )}
          <UpdateNote onClose={closeUpdate} onUndo={(ids) => app.cancelEvents(ids, null)} update={['Today', 'Schedule'].includes(activeView) ? app.dayUpdate : null} />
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
