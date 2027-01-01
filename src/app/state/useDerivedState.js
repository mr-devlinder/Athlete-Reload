import { useMemo } from 'react'
import { getAthleteInsights } from '../../domain/insights'
import { getHydrationTarget, getNutritionTargets, getNutritionTotals } from '../../lib/nutrition'
import { canCheckIn, isCheckInFor, isEventActionable } from '../../utils/events'
import { getRecommendation } from '../../utils/readiness'
import { applyPainMapToCheckIn, normalizeCheckInScales } from '../helpers/checkIn'
import { getCorrectedHistory } from '../helpers/corrections'
import { getReadinessContext } from '../helpers/readiness'
import {
  getSessionFromEvent,
  getSessionFromSchedule,
  getYesterdayLoadFromSchedule,
  sortScheduleEvents,
} from '../helpers/schedule'
import { getHydrationStatus, getMealNutritionBreakdown } from '../helpers/wellness'

// Values worked out from the state, such as today's events and the next check-in.
export function useDerivedState(state) {
  const {
    athleteProfile,
    checkIn,
    checkouts,
    dailyWellness,
    history,
    isEditingToday,
    nutritionHistory,
    painIssues,
    painReports,
    recoveryCompletions,
    schedule,
    selectedCheckInEventId,
    todayIso,
  } = state

  const todayEvents = useMemo(
    () => sortScheduleEvents(schedule.filter((event) => event.date === todayIso)),
    [schedule, todayIso],
  )

  const completedCheckoutEventIds = useMemo(
    () => new Set(checkouts.map((checkout) => checkout.eventId).filter(Boolean)),
    [checkouts],
  )

  const completedCheckInEventIds = useMemo(
    () => new Set(schedule.filter((event) => history.some((entry) => isCheckInFor(entry, event))).map((event) => event.id)),
    [history, schedule],
  )

  // The next one still waiting for a check-in, or the next one that could be updated.
  const currentTodayCheckInEvent = useMemo(() => {
    const open = todayEvents.filter((event) => canCheckIn(event) && !completedCheckoutEventIds.has(event.id))
    return open.find((event) => !completedCheckInEventIds.has(event.id)) ?? open[0] ?? null
  }, [completedCheckInEventIds, completedCheckoutEventIds, todayEvents])

  const nextEvent = useMemo(
    () => sortScheduleEvents(schedule.filter((event) => event.date > todayIso && isEventActionable(event)))[0],
    [schedule, todayIso],
  )

  const selectedCheckInEvent = useMemo(() => {
    const selected = todayEvents.find((event) => event.id === selectedCheckInEventId)
    return canCheckIn(selected) && !completedCheckoutEventIds.has(selected.id) ? selected : currentTodayCheckInEvent
  }, [completedCheckoutEventIds, currentTodayCheckInEvent, selectedCheckInEventId, todayEvents])

  const scheduleDrivenCheckIn = useMemo(
    () => ({
      ...applyPainMapToCheckIn(normalizeCheckInScales(checkIn)),
      checkInType: 'pre_event',
      eventDate: selectedCheckInEvent?.date ?? todayIso,
      eventId: selectedCheckInEvent?.id ?? null,
      eventTime: selectedCheckInEvent?.time ?? '',
      eventTitle: selectedCheckInEvent?.title ?? 'Open training day',
      hydration: getHydrationStatus(dailyWellness?.hydrationMl, athleteProfile, schedule, todayIso),
      hydrationMl: Math.max(0, Number(dailyWellness?.hydrationMl ?? 0)),
      notes: '',
      plannedIntensity: selectedCheckInEvent?.load ?? 'Open',
      session: getSessionFromEvent(selectedCheckInEvent) || getSessionFromSchedule(todayEvents),
      yesterdayLoad: getYesterdayLoadFromSchedule(schedule),
    }),
    [athleteProfile, checkIn, dailyWellness?.hydrationMl, schedule, selectedCheckInEvent, todayEvents, todayIso],
  )

  const nutritionContext = useMemo(() => {
    const entries = dailyWellness?.nutritionEntries ?? []
    const hydrationMl = Math.max(0, Number(dailyWellness?.hydrationMl ?? 0))

    return {
      hasFoodLogs: entries.length > 0,
      hasHydrationLogs: hydrationMl > 0,
      hydrationMl,
      hydrationTargetMl: getHydrationTarget(athleteProfile, schedule, todayIso, checkouts),
      mealBreakdown: getMealNutritionBreakdown(entries),
      targets: getNutritionTargets(athleteProfile, schedule, todayIso, checkouts),
      totals: entries.length > 0 ? getNutritionTotals(entries) : null,
    }
  }, [athleteProfile, checkouts, dailyWellness?.hydrationMl, dailyWellness?.nutritionEntries, schedule, todayIso])

  const localRecommendation = useMemo(
    () => getRecommendation(scheduleDrivenCheckIn, getReadinessContext({ athleteProfile, checkouts, dailyWellness, event: selectedCheckInEvent, history, painIssues, painReports, recoveryCompletions, schedule, todayIso })),
    [athleteProfile, checkouts, dailyWellness, history, painIssues, painReports, recoveryCompletions, schedule, scheduleDrivenCheckIn, selectedCheckInEvent, todayIso],
  )

  const recommendation = localRecommendation

  const currentEntry = useMemo(
    () => ({
      date: selectedCheckInEvent?.date ?? todayIso,
      checkInType: 'pre_event',
      eventId: selectedCheckInEvent?.id ?? null,
      eventTime: selectedCheckInEvent?.time ?? '',
      eventTitle: selectedCheckInEvent?.title ?? scheduleDrivenCheckIn.session,
      id: selectedCheckInEvent?.id
        ? `pre-check-${selectedCheckInEvent.id}`
        : `pre-check-${todayIso}`,
      day: 'Today',
      energy: checkIn.energy,
      ready: checkIn.ready,
      score: recommendation.score,
      soreness: checkIn.soreness,
      soreArea: checkIn.soreArea,
      pain: checkIn.pain,
      location: checkIn.location,
      fatigue: checkIn.fatigue,
      illnessSymptoms: checkIn.illnessSymptoms,
      legHeaviness: checkIn.legHeaviness,
      sleep: checkIn.sleep,
      sleepQuality: checkIn.sleepQuality,
      stress: checkIn.stress,
      yesterdayLoad: scheduleDrivenCheckIn.yesterdayLoad,
      hydration: scheduleDrivenCheckIn.hydration,
      hydrationMl: scheduleDrivenCheckIn.hydrationMl,
      injuryType: checkIn.injuryType,
      painType: checkIn.painType,
      painMap: checkIn.painMap,
      hurtsWhen: checkIn.hurtsWhen,
      expectedDifficulty: checkIn.expectedDifficulty,
      plannedIntensity: selectedCheckInEvent?.load ?? 'Open',
      session: scheduleDrivenCheckIn.session,
      note: checkIn.notes,
    }),
    [
      checkIn.energy,
      checkIn.ready,
      checkIn.expectedDifficulty,
      checkIn.fatigue,
      checkIn.illnessSymptoms,
      checkIn.legHeaviness,
      checkIn.hurtsWhen,
      checkIn.injuryType,
      checkIn.location,
      checkIn.notes,
      checkIn.pain,
      checkIn.painMap,
      checkIn.painType,
      checkIn.sleep,
      checkIn.sleepQuality,
      checkIn.soreness,
      checkIn.soreArea,
      checkIn.stress,
      recommendation.score,
      scheduleDrivenCheckIn.session,
      scheduleDrivenCheckIn.hydration,
      scheduleDrivenCheckIn.hydrationMl,
      scheduleDrivenCheckIn.yesterdayLoad,
      selectedCheckInEvent,
      todayIso,
    ],
  )

  const isCheckInSavedToday = useMemo(
    () =>
      !isEditingToday &&
      history.some((entry) =>
        selectedCheckInEvent?.id
          ? isCheckInFor(entry, selectedCheckInEvent)
          : entry.date === todayIso,
      ),
    [history, isEditingToday, selectedCheckInEvent, todayIso],
  )

  const correctedHistory = useMemo(
    () => getCorrectedHistory({ athleteProfile, checkouts, history, nutritionHistory, painIssues, painReports, recoveryCompletions, schedule }),
    [athleteProfile, checkouts, history, nutritionHistory, painIssues, painReports, recoveryCompletions, schedule],
  )

  const trendInsights = useMemo(
    () => getAthleteInsights({ history: correctedHistory, checkouts, painReports, today: todayIso }),
    [checkouts, correctedHistory, painReports, todayIso],
  )

  return {
    todayEvents,
    completedCheckoutEventIds,
    completedCheckInEventIds,
    currentTodayCheckInEvent,
    nextEvent,
    selectedCheckInEvent,
    scheduleDrivenCheckIn,
    nutritionContext,
    localRecommendation,
    recommendation,
    currentEntry,
    isCheckInSavedToday,
    correctedHistory,
    trendInsights,
  }
}
