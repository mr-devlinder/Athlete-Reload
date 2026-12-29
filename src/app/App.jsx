import { Suspense } from 'react'
import { AgeGate } from '../components/onboarding/AgeGate'
import { OnboardingFlow } from '../components/onboarding/OnboardingFlow'
import { shouldShowStartupLoader } from '../lib/startupFlow'
import { AppDialogs } from './AppDialogs'
import { AppShell } from './AppShell'
import { AccountScreen } from './AppScreens'
import { getAuthDisplayName } from './helpers/profile'
import { AuthGate } from './navigation/lazyViews'
import { StartupLoader } from './startup/StartupLoader'
import { useApp } from './state/useApp'

export default function App() {
  const app = useApp()
  const { ageAccess, athleteProfile, displayPreferences, session } = app

  if (shouldShowStartupLoader({ isAppUnlocked: app.isAppUnlocked, isStartupComplete: app.isStartupComplete })) {
    return (
      <StartupLoader
        isReady={app.areViewsReady && app.isAuthReady && Boolean(session) && app.isProfileReady}
        motion={displayPreferences.startupMotion}
        onComplete={() => app.setIsStartupComplete(true)}
      />
    )
  }

  return (
    <main className={`app-shell density-${displayPreferences.density} motion-${displayPreferences.startupMotion}`}>
      {renderStage()}
      <AppDialogs app={app} />
    </main>
  )

  // One stage shows at a time: signed out, setting up, confirming age, or the app itself.
  function renderStage() {
    if (!app.isAppUnlocked) {
      return (
        <Suspense fallback={<div className="public-entry-loading" aria-hidden="true" />}>
          <AuthGate
            initialMode={app.authEntryMode}
            rememberedSession={session}
            onAuthenticated={app.finishAuthentication}
            onDemoSession={app.startDemoSession}
            onOpenLegal={app.setActiveLegalModal}
            onUseRememberedSession={app.unlockRememberedSession}
          />
        </Suspense>
      )
    }

    if (!app.isAuthReady || !session || !app.isProfileReady) return null

    if (!athleteProfile?.onboardingCompleted && !app.onboardingTour) {
      return (
        <OnboardingFlow
          associations={app.associations}
          initialDisplayName={athleteProfile?.displayName || getAuthDisplayName(session)}
          onComplete={app.completeOnboarding}
          onCreateAssociation={app.createOnboardingAssociation}
        />
      )
    }

    if (ageAccess.status === 'allowed') return <AppShell app={app} />

    if (ageAccess.status === 'restricted' && app.isRestrictedDataControlsOpen) {
      return (
        <div className="restricted-data-controls">
          <button className="secondary-button" onClick={() => app.setIsRestrictedDataControlsOpen(false)} type="button">Back to age notice</button>
          <Suspense fallback={null}><AccountScreen app={app} /></Suspense>
        </div>
      )
    }

    return (
      <AgeGate
        profile={athleteProfile}
        onOpenDataControls={() => app.setIsRestrictedDataControlsOpen(true)}
        onSave={app.confirmAthleteAge}
        onSignOut={app.requestSignOut}
      />
    )
  }
}
