import { useEffect, useEffectEvent } from 'react'
import { shouldRestartStartupForAuthEvent } from '../../lib/startupFlow'
import { supabase } from '../../lib/supabaseClient'
import { recordLegalConsent } from '../../repositories'

export function useSessionEffects(ctx) {
  const {
    hasEnteredAuthenticatedAppRef,
    isAppUnlocked,
    isSigningOutRef,
    isStartupComplete,
    isSupabaseSession,
    resetAccountStateRef,
    session,
    setAuthEntryMode,
    setIsAppUnlocked,
    setIsAuthReady,
    setIsStartupComplete,
    setSession,
  } = ctx

  resetAccountStateRef.current = ctx.resetAccountState

  const resetDeletedSessionEvent = useEffectEvent(ctx.resetDeletedSession)

  useEffect(() => {
    if (!supabase) {
      return undefined
    }

    let isMounted = true

    async function savePendingOauthConsent(nextSession) {
      if (!nextSession) return
      const pendingSource = sessionStorage.getItem('athlete-reload-pending-legal-consent')
      const metadata = nextSession.user?.user_metadata ?? {}
      const source = pendingSource || (metadata.age_16_or_older_confirmed ? 'password_signup' : '')
      if (!source) return
      try {
        await recordLegalConsent(source)
        sessionStorage.removeItem('athlete-reload-pending-legal-consent')
      } catch (error) {
        console.error('Unable to record legal consent', error)
      }
    }

    supabase.auth.getSession().then(({ data }) => {
      if (isMounted) {
        void savePendingOauthConsent(data.session)
        setSession(data.session)
        if (data.session && !hasEnteredAuthenticatedAppRef.current) setIsStartupComplete(false)
        setIsAppUnlocked(Boolean(data.session))
        setIsAuthReady(true)
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      void savePendingOauthConsent(nextSession)
      if (event === 'SIGNED_OUT') {
        resetAccountStateRef.current?.()
        return
      }
      isSigningOutRef.current = false
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY') {
        setAuthEntryMode('reset-password')
      }
      if (!nextSession) {
        setIsAppUnlocked(false)
        setAuthEntryMode('landing')
      } else if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
        if (shouldRestartStartupForAuthEvent({ event, hasEnteredAuthenticatedApp: hasEnteredAuthenticatedAppRef.current })) {
          setIsStartupComplete(false)
        }
        setIsAppUnlocked(true)
      } else if (event === 'TOKEN_REFRESHED') {
        setIsAppUnlocked(true)
      }
      setIsAuthReady(true)
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [hasEnteredAuthenticatedAppRef, isSigningOutRef, resetAccountStateRef, setAuthEntryMode, setIsAppUnlocked, setIsAuthReady, setIsStartupComplete, setSession])

  useEffect(() => {
    if (isStartupComplete && isAppUnlocked && session?.user) hasEnteredAuthenticatedAppRef.current = true
  }, [hasEnteredAuthenticatedAppRef, isAppUnlocked, isStartupComplete, session?.user])

  useEffect(() => {
    if (!isSupabaseSession) {
      return undefined
    }

    let isMounted = true

    async function validateCurrentUser() {
      const { data, error } = await supabase.auth.getUser()
      const userWasDeleted = !data.user && (
        !error
        || error.status === 401
        || error.status === 403
        || error.code === 'user_not_found'
        || error.code === 'invalid_token'
      )

      if (isMounted && userWasDeleted) {
        await resetDeletedSessionEvent()
      }
    }

    const handleFocus = () => {
      void validateCurrentUser()
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void validateCurrentUser()
      }
    }

    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    const intervalId = window.setInterval(validateCurrentUser, 30000)

    return () => {
      isMounted = false
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.clearInterval(intervalId)
    }
  }, [isSupabaseSession])
}
