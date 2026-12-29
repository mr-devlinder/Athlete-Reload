import { useEffect } from 'react'
import { applyTheme, persistTheme } from '../../lib/theme'
import { preloadViews } from '../navigation/lazyViews'

export function useShellEffects(ctx) {
  const {
    activeView,
    displayPreferences,
    previousActiveViewRef,
    setAreViewsReady,
    setIsAccountMenuOpen,
  } = ctx

  useEffect(() => {
    persistTheme(displayPreferences.theme)
    applyTheme(displayPreferences.theme)
  }, [displayPreferences.theme])

  useEffect(() => {
    previousActiveViewRef.current = activeView
  }, [activeView, previousActiveViewRef])

  useEffect(() => {
    setIsAccountMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [activeView, setIsAccountMenuOpen])

  useEffect(() => {
    let active = true
    preloadViews().then(() => {
      if (active) setAreViewsReady(true)
    }).catch(() => {
      // A failed view import will surface through the app error boundary on reload.
    })
    return () => { active = false }
  }, [setAreViewsReady])
}
