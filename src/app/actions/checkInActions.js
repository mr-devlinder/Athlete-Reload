import { getPainReportsWithResolutions, normalizePainMapScale } from '../../data/bodyPainMap'
import { addWrittenGuidance } from '../../domain/recommendation/writtenGuidance'
import { getSleepAlreadyLogged } from '../../domain/wellness/progressiveFlow'
import { createRecommendationRecord, saveCheckInWithPainReports, upsertAthleteBaselines } from '../../repositories'
import { getPersonalBaseline, getRollingBaselineRecords } from '../../utils/baselines'
import { clearDraft } from '../../utils/draftStorage'
import { getRecommendation } from '../../utils/readiness'
import {
  applyPainMapToCheckIn,
  areCheckInsEquivalent,
  checkInFromHistoryEntry,
  getFreshCheckInDefaults,
  getSharedSleepContext,
  normalizeFivePointValue,
} from '../helpers/checkIn'
import { getNextTodayEventAfter, isInsideCheckInWindow } from '../helpers/schedule'
import { getReadinessContext } from '../helpers/readiness'
import { getHydrationStatus } from '../helpers/wellness'

export function createCheckInActions(ctx) {
  const {
    athleteProfile,
    checkIn,
    checkouts,
    currentEntry,
    currentTodayCheckInEvent,
    dailyWellness,
    eventPreparationContext,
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
    if (['energy', 'soreness', 'fatigue', 'legHeaviness', 'sleepQuality'].includes(field)) {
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

    const previousEntry = isEditingToday
      ? history.find((entry) =>
          selectedCheckInEvent?.id
            ? entry.eventId === selectedCheckInEvent.id
            : entry.date === todayIso,
        )
      : null

    if (isEditingToday && previousEntry?.recommendation && areCheckInsEquivalent(scheduleDrivenCheckIn, previousEntry)) {
      setIsEditingToday(false)
      await new Promise((resolve) => window.setTimeout(resolve, 1000))
      setActiveView('Today')
      setSubmittedRecommendation(previousEntry.recommendation)
      setSubmittedRecommendationContext({
        checkIn: previousEntry,
        scoreLabel: 'readiness',
        session: scheduleDrivenCheckIn.session,
        title: `Your plan for ${scheduleDrivenCheckIn.session}`,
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
    const finalRecommendation = addWrittenGuidance(getRecommendation({
      ...savedCheckIn,
      baseline,
      baselineSampleSize: baseline.sampleSize,
    }, getReadinessContext({ athleteProfile, checkouts, dailyWellness, event: selectedCheckInEvent, history, painIssues, painReports, recoveryCompletions, schedule, todayIso })), {
      fuelStatus: eventPreparationContext?.fuel?.status,
      hydrationStatus: eventPreparationContext?.hydration?.status,
      requestType: 'check_in',
    })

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
            sourceId: isEditingToday ? previousEntry?.id : null,
            sourceType: 'check_in',
            triggerMovement: savedCheckIn.hurtsWhen,
          },
          painReports.filter((report) => report.sourceId !== previousEntry?.id),
        ), isEditingToday ? previousEntry?.id : null)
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
        setPersistenceNotice('We couldn’t save your check-in right now. Your answers are still here, so check your connection and try again.')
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
      checkIn: savedCheckIn,
      scoreLabel: 'readiness',
      session: scheduleDrivenCheckIn.session,
      title: `Your plan for ${scheduleDrivenCheckIn.session}`,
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
      const existingEntry = history.find((entry) => entry.eventId === nextEvent.id)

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

  function openPreCheckIn(event) {
    if (!isInsideCheckInWindow(event)) return
    if (event?.id !== currentTodayCheckInEvent?.id) return

    setSelectedCheckInEventId(event?.id ?? null)
    setIsEditingToday(false)
    setCheckIn({
      ...getFreshCheckInDefaults(),
      hydration: getHydrationStatus(dailyWellness.hydrationMl, athleteProfile, schedule, todayIso),
      hydrationMl: dailyWellness.hydrationMl,
    })
    setActiveView('Check-in')
  }

  function editTodayCheckIn() {
    const todayEntry = history.find((entry) =>
      selectedCheckInEvent?.id
        ? entry.eventId === selectedCheckInEvent.id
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
