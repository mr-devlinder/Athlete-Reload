import { getPainReportsWithResolutions, normalizePainMapScale } from '../../data/bodyPainMap'
import { eventTitle } from '../../domain/voice/words'
import { getSleepAlreadyLogged } from '../../domain/wellness/questions'
import { createRecommendationRecord, saveCheckInWithPainReports, upsertAthleteBaselines } from '../../repositories'
import { getPersonalBaseline, getRollingBaselineRecords } from '../../utils/baselines'
import { clearDraft } from '../../utils/draftStorage'
import { canCheckIn, isCheckInFor } from '../../utils/events'
import { getRecommendation } from '../../utils/readiness'
import {
  applyPainMapToCheckIn,
  areCheckInsEquivalent,
  checkInFromHistoryEntry,
  getFreshCheckInDefaults,
  getSharedSleepContext,
  normalizeFivePointValue,
} from '../helpers/checkIn'
import { getNextTodayEventAfter } from '../helpers/schedule'
import { getReadinessContext } from '../helpers/readiness'
import { getHydrationStatus } from '../helpers/wellness'

export function createCheckInActions(ctx) {
  const {
    athleteProfile,
    checkIn,
    checkouts,
    currentEntry,
    dailyWellness,
    history,
    isEditingToday,
    isSavingCheckIn,
    isSupabaseSession,
    painIssues,
    painReports,
    recoveryCompletions,
    schedule,
    scheduleDrivenCheckIn,
    selectedCheckInEvent,
    session,
    setActiveView,
    setCheckIn,
    setDataStatus,
    setGuidanceNotice,
    setHistory,
    setIsEditingToday,
    setIsSavingCheckIn,
    setPainReports,
    setPersistenceNotice,
    setSelectedCheckInEventId,
    setSubmittedRecommendation,
    setSubmittedRecommendationContext,
    todayIso,
  } = ctx

  function updateField(field, value) {
    if (['ready', 'energy', 'soreness', 'fatigue', 'legHeaviness', 'sleepQuality'].includes(field)) {
      setCheckIn((current) => ({
        ...current,
        [field]: normalizeFivePointValue(value, field === 'energy' || field === 'sleepQuality' ? 5 : 0),
      }))
      return
    }

    if (field === 'hydrationMl') {
      const hydrationMl = Math.max(0, Number(value) || 0)

      setCheckIn((current) => ({
        ...current,
        hydration: getHydrationStatus(hydrationMl, athleteProfile, schedule, todayIso),
        hydrationMl,
      }))
      return
    }

    if (field === 'painMap') {
      setCheckIn((current) => applyPainMapToCheckIn({
        ...current,
        painMap: value,
      }))
      return
    }

    if (field === 'pain' && value === 0) {
      setCheckIn((current) => ({
        ...current,
        affectedMovement: null,
        hurtsWhen: null,
        injuryType: null,
        location: null,
        pain: 0,
        painDetails: {},
        painTrend: null,
        painType: null,
      }))
      return
    }

    if (field === 'pain' && value > 0 && checkIn.pain === 0) {
      setCheckIn((current) => ({
        ...current,
        pain: value,
        painType: 'Tight / pulling',
      }))
      return
    }

    setCheckIn((current) => ({
      ...current,
      [field]: value,
    }))
  }

  async function saveCheckIn(submission = null) {
    if (isSavingCheckIn) return

    setGuidanceNotice('')
    setPersistenceNotice('')
    setIsSavingCheckIn(true)

    // One check-in per event, so checking in again after the event moved replaces the first one.
    const previousEntry = selectedCheckInEvent?.id
      ? history.find((entry) => entry.eventId === selectedCheckInEvent.id) ?? null
      : isEditingToday ? history.find((entry) => entry.date === todayIso) : null

    if (isEditingToday && previousEntry?.recommendation && areCheckInsEquivalent(scheduleDrivenCheckIn, previousEntry)) {
      setIsEditingToday(false)
      await new Promise((resolve) => window.setTimeout(resolve, 1000))
      setActiveView('Today')
      setSubmittedRecommendation(previousEntry.recommendation)
      setSubmittedRecommendationContext({
        title: selectedCheckInEvent ? eventTitle(selectedCheckInEvent) : 'Today',
      })
      setIsSavingCheckIn(false)
      return
    }

    const rawSavedCheckIn = {
      ...scheduleDrivenCheckIn,
      ...submission,
      ...getSleepAlreadyLogged(history, selectedCheckInEvent, submission ?? scheduleDrivenCheckIn),
    }
    const savedCheckIn = {
      ...rawSavedCheckIn,
      painMap: normalizePainMapScale(rawSavedCheckIn.painMap, rawSavedCheckIn.pain),
    }
    const baseline = getPersonalBaseline(history, selectedCheckInEvent)
    const finalRecommendation = getRecommendation({
      ...savedCheckIn,
      baseline,
      baselineSampleSize: baseline.sampleSize,
    }, getReadinessContext({ athleteProfile, checkouts, dailyWellness, event: selectedCheckInEvent, history, painIssues, painReports, recoveryCompletions, schedule, todayIso }))

    if (isSupabaseSession) {
      let savedEntry = null
      try {
        const result = await saveCheckInWithPainReports(savedCheckIn, finalRecommendation, getPainReportsWithResolutions(
          savedCheckIn.painMap,
          {
            date: savedCheckIn.eventDate ?? todayIso,
            notes: savedCheckIn.notes,
            painDetails: savedCheckIn.painDetails,
            relatedEventId: savedCheckIn.eventId,
            sourceId: previousEntry?.id ?? null,
            sourceType: 'check_in',
            triggerMovement: savedCheckIn.hurtsWhen,
          },
          painReports.filter((report) => report.sourceId !== previousEntry?.id),
        ), previousEntry?.id ?? null)
        savedEntry = result.record
        const savedPainReports = result.painReports
        setHistory((current) => [
          savedEntry,
          ...current.filter((entry) =>
            savedEntry.eventId
              ? entry.eventId !== savedEntry.eventId
              : entry.date !== savedEntry.date,
          ),
        ])
        setPainReports((current) => [
          ...savedPainReports,
          ...current.filter((report) => report.sourceId !== savedEntry.id && report.sourceId !== previousEntry?.id),
        ])
        if (athleteProfile?.athleteId) {
          const recommendationRecord = await createRecommendationRecord({
            athleteId: athleteProfile.athleteId,
            sourceType: 'check_in',
            sourceId: savedEntry.id,
            recommendation: finalRecommendation,
            contextSnapshot: {
              eventId: savedCheckIn.eventId,
              eventDate: savedCheckIn.eventDate,
              engineVersion: finalRecommendation.engineVersion,
            },
          }).catch((error) => { console.warn('Unable to store recommendation record.', error); return null })
          if (recommendationRecord?.id) finalRecommendation.recordId = recommendationRecord.id
          const nextHistory = [savedEntry, ...history.filter((entry) => entry.id !== savedEntry.id)]
          upsertAthleteBaselines({
            athleteId: athleteProfile.athleteId,
            records: getRollingBaselineRecords({ checkouts, event: selectedCheckInEvent, history: nextHistory, painReports, recoveryCompletions }),
          }).catch((error) => console.warn('Unable to update athlete baselines.', error))
        }
        setDataStatus('synced')
      } catch (error) {
        console.error(error)
        setDataStatus('error')
        setPersistenceNotice('Your answers are still here. Check your connection and try again.')
        setIsSavingCheckIn(false)
        return
      }
    } else {
      const localEntry = {
        ...currentEntry,
        ...savedCheckIn,
        createdAt: new Date().toISOString(),
        date: currentEntry.date,
        recommendation: finalRecommendation,
        score: finalRecommendation.score,
      }
      setHistory((current) => [
        localEntry,
        ...current.filter((entry) =>
          currentEntry.eventId
            ? entry.eventId !== currentEntry.eventId
            : entry.date !== currentEntry.date,
        ),
      ])
      setPainReports((current) => [
        ...getPainReportsWithResolutions(savedCheckIn.painMap, {
          date: savedCheckIn.eventDate ?? todayIso,
          notes: savedCheckIn.notes,
          painDetails: savedCheckIn.painDetails,
          relatedEventId: savedCheckIn.eventId,
          sourceId: currentEntry.id ?? currentEntry.eventId ?? currentEntry.date,
          sourceType: 'check_in',
          triggerMovement: savedCheckIn.hurtsWhen,
        }, current.filter((report) => report.sourceId !== (currentEntry.id ?? currentEntry.eventId ?? currentEntry.date))).map((report) => ({
          ...report,
          createdAt: new Date().toISOString(),
          id: `pain-${Date.now()}-${report.bodyPart}`,
        })),
        ...current.filter((report) =>
          report.sourceId !== (currentEntry.id ?? currentEntry.eventId ?? currentEntry.date)
        ),
      ])
    }

    setIsEditingToday(false)
    clearDraft({ accountId: session?.user?.id ?? 'guest', feature: 'checkin', scope: selectedCheckInEvent?.id ?? todayIso })
    await new Promise((resolve) => window.setTimeout(resolve, 1000))
    setActiveView('Today')
    setSubmittedRecommendation(finalRecommendation)
    setSubmittedRecommendationContext({
      title: selectedCheckInEvent ? eventTitle(selectedCheckInEvent) : 'Today',
    })
    setIsSavingCheckIn(false)
  }

  function advanceCheckInAfterCheckout(event, savedCheckout) {
    if (event.date !== todayIso) return

    const completedEventIds = new Set([
      ...checkouts.map((item) => item.eventId),
      savedCheckout.eventId,
    ])
    const nextEvent = getNextTodayEventAfter(schedule, event.id, todayIso, completedEventIds)

    if (nextEvent) {
      const existingEntry = history.find((entry) => isCheckInFor(entry, nextEvent))

      setSelectedCheckInEventId(nextEvent.id)
      setIsEditingToday(false)
      setCheckIn((current) =>
        existingEntry
          ? checkInFromHistoryEntry(existingEntry, current)
          : {
              ...getFreshCheckInDefaults(),
              ...getSharedSleepContext(history, todayIso),
              hydration: getHydrationStatus(dailyWellness.hydrationMl, athleteProfile, schedule, todayIso),
              hydrationMl: dailyWellness.hydrationMl,
            },
      )
    }
  }

  // Opening one that's already answered starts from those answers.
  function openPreCheckIn(event) {
    if (!canCheckIn(event)) return
    const entry = history.find((item) => isCheckInFor(item, event))
    const fresh = { ...getFreshCheckInDefaults(), ...getSharedSleepContext(history, todayIso) }

    setSelectedCheckInEventId(event.id)
    setIsEditingToday(Boolean(entry))
    setCheckIn({
      ...checkInFromHistoryEntry(entry, fresh),
      hydration: getHydrationStatus(dailyWellness.hydrationMl, athleteProfile, schedule, todayIso),
      hydrationMl: dailyWellness.hydrationMl,
    })
    setActiveView('Check-in')
  }

  function editTodayCheckIn() {
    const todayEntry = history.find((entry) =>
      selectedCheckInEvent?.id
        ? isCheckInFor(entry, selectedCheckInEvent)
        : entry.date === todayIso,
    )

    setCheckIn((current) => checkInFromHistoryEntry(todayEntry, current))
    setIsEditingToday(true)
  }

  return {
    updateField,
    saveCheckIn,
    advanceCheckInAfterCheckout,
    openPreCheckIn,
    editTodayCheckIn,
  }
}
