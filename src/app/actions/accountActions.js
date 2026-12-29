import { normalizeDisplayPreferences } from '../../lib/displayPreferences'
import { supabase } from '../../lib/supabaseClient'
import { readStoredTheme } from '../../lib/theme'
import { upsertAthleteProfile, upsertPrivacyPreferences } from '../../repositories'
import { clearAccountDrafts } from '../../utils/draftStorage'
import { clearUserStorage } from '../../utils/storage'
import { normalizeProfileUnits, privacyDefaults } from '../helpers/profile'

export function createAccountActions(ctx) {
  const {
    athleteProfile,
    isSigningOutRef,
    isSupabaseSession,
    privacyPreferences,
    session,
    setActiveView,
    setAssociations,
    setAthleteProfile,
    setAuthEntryMode,
    setCheckouts,
    setDailyWellness,
    setDataStatus,
    setEventTemplates,
    setGeneratedRecoveryPlan,
    setHistory,
    setIsAppUnlocked,
    setIsAccountMenuOpen,
    setIsProfileReady,
    setIsSignOutConfirmOpen,
    setIsStartupComplete,
    setNutritionHistory,
    setOnboardingTour,
    setPainIssues,
    setPainReports,
    setPrivacyPreferences,
    setRecoveryCompletions,
    setRecoveryPlans,
    setRecoveryPlanStatus,
    setSavedRoutines,
    setSchedule,
    setSession,
    setShareAuditLogs,
    setTournaments,
    todayIso,
  } = ctx

  async function updateReminderPreference(enabled) {
    let remindersEnabled = Boolean(enabled)

    if (remindersEnabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const permission = await Notification.requestPermission()
      remindersEnabled = permission === 'granted'
    }

    if (remindersEnabled && (typeof Notification === 'undefined' || Notification.permission !== 'granted')) {
      return false
    }

    const nextPreferences = { ...privacyPreferences, remindersEnabled }
    setPrivacyPreferences(nextPreferences)

    if (!isSupabaseSession) return true

    try {
      const saved = await upsertPrivacyPreferences(nextPreferences)
      setPrivacyPreferences(saved)
      return true
    } catch (error) {
      console.error(error)
      setDataStatus('error')
      return false
    }
  }

  async function updateDisplayPreference(key, value) {
    const display = normalizeDisplayPreferences({ ...privacyPreferences.display, [key]: value }, athleteProfile?.unitSystem)
    const nextPreferences = { ...privacyPreferences, display }
    const previousPreferences = privacyPreferences
    const previousProfile = athleteProfile
    setPrivacyPreferences(nextPreferences)

    if (key === 'unitSystem') {
      setAthleteProfile((current) => current ? { ...current, unitSystem: display.unitSystem } : current)
    }

    if (!isSupabaseSession) return true

    try {
      const saves = [upsertPrivacyPreferences(nextPreferences)]
      if (key === 'unitSystem' && athleteProfile) saves.push(upsertAthleteProfile({ ...athleteProfile, unitSystem: display.unitSystem }))
      const [savedPreferences, savedProfile] = await Promise.all(saves)
      setPrivacyPreferences(savedPreferences)
      if (savedProfile) setAthleteProfile(normalizeProfileUnits(savedProfile))
      return true
    } catch (error) {
      console.error('Unable to save display preference', error)
      setPrivacyPreferences(previousPreferences)
      setAthleteProfile(previousProfile)
      setDataStatus('error')
      return false
    }
  }

  async function updateAthleteProfile(profile) {
    const nextProfile = {
      ...athleteProfile,
      ...profile,
      onboardingCompleted: true,
    }

    if (isSupabaseSession) {
      const savedProfile = await upsertAthleteProfile(nextProfile)
      setAthleteProfile(savedProfile)
      return
    }

    setAthleteProfile(nextProfile)
  }

  async function confirmAthleteAge(profile) {
    const nextProfile = {
      ...athleteProfile,
      ...profile,
      onboardingCompleted: true,
    }

    if (isSupabaseSession) {
      // Age confirmation must not fail because an optional physiology table is
      // temporarily unavailable during the additive compatibility rollout.
      const savedProfile = await upsertAthleteProfile(nextProfile, { skipPhysiology: true })
      setAthleteProfile(savedProfile)
      return
    }

    setAthleteProfile(nextProfile)
  }

  function finishAuthentication(nextSession) {
    setIsStartupComplete(false)
    setSession(nextSession)
    setIsAppUnlocked(true)
    setAuthEntryMode('landing')
  }

  function startDemoSession(email) {
    setIsStartupComplete(false)
    setSession({
      user: {
        email,
      },
    })
    setIsAppUnlocked(true)
  }

  function unlockRememberedSession() {
    setIsStartupComplete(false)
    setIsAppUnlocked(true)
  }

  function requestSignOut() {
    setIsAccountMenuOpen(false)
    setIsSignOutConfirmOpen(true)
  }

  async function signOut() {
    isSigningOutRef.current = true
    clearUserStorage()
    ctx.resetAccountState()

    if (supabase) {
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) console.error('Unable to revoke the local session', error)
    }
    isSigningOutRef.current = false
  }

  async function resetDeletedSession() {
    isSigningOutRef.current = true
    if (supabase) {
      await supabase.auth.signOut({ scope: 'local' })
    }

    clearUserStorage()
    ctx.resetAccountState()
    isSigningOutRef.current = false
  }

  function resetAccountState() {
    isSigningOutRef.current = true
    clearAccountDrafts(session?.user?.id ?? 'guest')
    setSchedule([])
    setAssociations([])
    setEventTemplates([])
    setHistory([])
    setCheckouts([])
    setPainReports([])
    setPainIssues([])
    setSavedRoutines([])
    setRecoveryCompletions([])
    setRecoveryPlans([])
    setGeneratedRecoveryPlan(null)
    setShareAuditLogs([])
    setTournaments([])
    setAthleteProfile(null)
    setDailyWellness({ date: todayIso, hydrationMl: 0, nutritionEntries: [] })
    setNutritionHistory([])
    setPrivacyPreferences(privacyDefaults)
    setSession(null)
    setIsAppUnlocked(false)
    setIsProfileReady(false)
    setAuthEntryMode('landing')
    setOnboardingTour(null)
    setDataStatus('idle')
    setActiveView('Today')
  }

  function applyRemoteSnapshot({ data, preferences, profile }) {
    setSchedule(data.schedule)
    setAssociations(data.associations)
    setEventTemplates(data.eventTemplates ?? [])
    setHistory(data.history)
    setCheckouts(data.checkouts)
    setPainReports(data.painReports)
    setPainIssues(data.painIssues)
    setSavedRoutines(data.savedRoutines)
    setRecoveryCompletions(data.recoveryCompletions ?? [])
    setRecoveryPlans(data.recoveryPlans ?? [])
    const latestLivingPlan = data.recoveryPlans?.[0]
    if (latestLivingPlan?.plan) {
      setGeneratedRecoveryPlan({ ...latestLivingPlan.plan, routine: undefined, generatedAt: latestLivingPlan.generatedAt ?? latestLivingPlan.refreshedAt, recordType: 'recovery_plan', sourceCheckoutId: latestLivingPlan.sourceCheckoutId ?? null })
      setRecoveryPlanStatus('saved')
    }
    setShareAuditLogs(data.shareAuditLogs)
    setTournaments(data.tournaments)
    setDailyWellness(data.wellness ?? { date: todayIso, hydrationMl: 0, nutritionEntries: [] })
    setNutritionHistory(data.wellnessHistory ?? [])
    const display = normalizeDisplayPreferences({
      ...preferences.display,
      theme: preferences.display?.theme ?? readStoredTheme(),
    }, profile?.unitSystem)
    setPrivacyPreferences({ ...privacyDefaults, ...preferences, display })
    setActiveView(display.defaultView)
    setAthleteProfile(profile)
    setIsProfileReady(true)
    setDataStatus('ready')
  }

  return {
    updateReminderPreference,
    updateDisplayPreference,
    updateAthleteProfile,
    confirmAthleteAge,
    finishAuthentication,
    startDemoSession,
    unlockRememberedSession,
    requestSignOut,
    signOut,
    resetDeletedSession,
    resetAccountState,
    applyRemoteSnapshot,
  }
}
