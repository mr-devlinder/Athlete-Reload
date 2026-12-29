import { useEffect } from 'react'
import { upsertAthleteInsights } from '../../repositories'
import { loadDraft, saveDraft } from '../../utils/draftStorage'
import { canPersistGuestState, saveState } from '../../utils/storage'
import { getFreshCheckInDefaults, normalizeCheckInScales } from '../helpers/checkIn'
import { privacyDefaults } from '../helpers/profile'
import { useAthleteSnapshotController } from '../state/useAthleteSnapshotController'

export function usePersistenceEffects(ctx) {
  const {
    associations,
    athleteProfile,
    checkIn,
    checkouts,
    dailyWellness,
    eventTemplates,
    history,
    hydratedCheckInDraftKeyRef,
    isAuthReady,
    isSigningOutRef,
    isSupabaseSession,
    nutritionHistory,
    painIssues,
    painReports,
    privacyPreferences,
    recoveryCompletions,
    recoveryPlans,
    savedRoutines,
    schedule,
    selectedCheckInEvent,
    session,
    setCheckIn,
    setDataStatus,
    setIsProfileReady,
    shareAuditLogs,
    todayIso,
    tournaments,
    trendInsights,
  } = ctx

  useEffect(() => {
    if (!session?.user || !athleteProfile?.athleteId) return
    upsertAthleteInsights({
      athleteId: athleteProfile.athleteId,
      insights: trendInsights,
    }).catch((error) => console.warn('Unable to update athlete insights.', error))
  }, [athleteProfile?.athleteId, session?.user, trendInsights])

  useEffect(() => {
    const accountId = session?.user?.id ?? 'guest'
    const scope = selectedCheckInEvent?.id ?? todayIso
    const identity = { accountId, feature: 'checkin', scope }
    hydratedCheckInDraftKeyRef.current = `${accountId}:${scope}`
    const savedDraft = loadDraft(identity)
    if (savedDraft) setCheckIn(normalizeCheckInScales({ ...getFreshCheckInDefaults(), ...savedDraft }))
  }, [hydratedCheckInDraftKeyRef, selectedCheckInEvent?.id, session?.user?.id, setCheckIn, todayIso])

  useEffect(() => {
    const accountId = session?.user?.id ?? 'guest'
    const scope = selectedCheckInEvent?.id ?? todayIso
    if (hydratedCheckInDraftKeyRef.current !== `${accountId}:${scope}`) return
    saveDraft({ accountId, feature: 'checkin', scope }, checkIn)
  }, [checkIn, hydratedCheckInDraftKeyRef, selectedCheckInEvent?.id, session?.user?.id, todayIso])

  useEffect(() => {
    if (!canPersistGuestState({
      authReady: isAuthReady,
      hasSupabaseSession: isSupabaseSession,
      isSigningOut: isSigningOutRef.current,
    })) {
      return
    }

    saveState({
      athleteProfile,
      checkIn,
      associations,
      eventTemplates,
      checkouts,
      history,
      painReports,
      painIssues,
      savedRoutines,
      recoveryCompletions,
      recoveryPlans,
      shareAuditLogs,
      tournaments,
      dailyWellness,
      nutritionHistory,
      privacyPreferences,
      schedule,
    })
  }, [associations, athleteProfile, checkIn, checkouts, dailyWellness, eventTemplates, history, isAuthReady, isSigningOutRef, isSupabaseSession, nutritionHistory, painIssues, painReports, privacyPreferences, recoveryCompletions, recoveryPlans, savedRoutines, schedule, shareAuditLogs, tournaments])

  useAthleteSnapshotController({
    enabled: isSupabaseSession,
    onDeletedSession: ctx.resetDeletedSession,
    onFailure: () => setIsProfileReady(false),
    onSnapshot: ctx.applyRemoteSnapshot,
    onStatus: setDataStatus,
    privacyDefaults,
    reloadKey: todayIso,
  })
}
