export function shouldShowStartupLoader({ hasStoredSession, isAppUnlocked, isAuthReady, isStartupComplete }) {
  // Someone who is signed in goes straight to loading, before the sign-in check has answered.
  return Boolean(!isStartupComplete && (isAppUnlocked || (!isAuthReady && hasStoredSession)))
}

// Supabase keeps the session under a key like "sb-<project>-auth-token".
export function hasStoredSession(storage = globalThis.localStorage) {
  try {
    return Object.keys(storage ?? {}).some((key) => /^sb-.+-auth-token$/.test(key))
  } catch {
    return false
  }
}

export function shouldRestartStartupForAuthEvent({ event, hasEnteredAuthenticatedApp }) {
  return !hasEnteredAuthenticatedApp && ['INITIAL_SESSION', 'SIGNED_IN'].includes(event)
}
