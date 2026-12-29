import { useMemo } from 'react'
import { getAthleteInsights } from '../../domain/insights'
import { getHydrationTarget, getNutritionTargets, getNutritionTotals } from '../../lib/nutrition'
import { getCheckInPreparationContext } from '../../utils/eventFuelContext'
import { getRecommendation } from '../../utils/readiness'
import { applyPainMapToCheckIn, normalizeCheckInScales } from '../helpers/checkIn'
import { getReadinessContext } from '../helpers/readiness'
import {
  getCheckInEventOptions,
  getSessionFromEvent,
  getSessionFromSchedule,
  getYesterdayLoadFromSchedule,
  isInsideCheckInWindow,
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
    () => new Set(history.map((entry) => entry.eventId).filter(Boolean)),
    [history],
  )

  const currentTodayCheckInEvent = useMemo(
    () => {
      const nextRequiredEvent = todayEvents.find((event) => isInsideCheckInWindow(event)
        && !completedCheckoutEventIds.has(event.id)
        && !completedCheckInEventIds.has(event.id))
      return nextRequiredEvent && isInsideCheckInWindow(nextRequiredEvent) ? nextRequiredEvent : null
    },
    [completedCheckInEventIds, completedCheckoutEventIds, todayEvents],
  )

  const nextEvent = useMemo(
    () => sortScheduleEvents(schedule.filter((event) => event.date > todayIso))[0],
    [schedule, todayIso],
  )

  const checkInEventOptions = useMemo(
    () => getCheckInEventOptions(schedule),
    [schedule],
  )

  const selectedCheckInEvent = useMemo(
    () => {
      const selectedEvent = checkInEventOptions.find((event) => event.id === selectedCheckInEventId)

      if (selectedEvent?.id === currentTodayCheckInEvent?.id) return selectedEvent

      return currentTodayCheckInEvent
    },
    [checkInEventOptions, currentTodayCheckInEvent, selectedCheckInEventId],
  )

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
      hydrationTargetMl: getHydrationTarget(athleteProfile, schedule, todayIso),
      mealBreakdown: getMealNutritionBreakdown(entries),
      targets: getNutritionTargets(athleteProfile, schedule, todayIso),
      totals: entries.length > 0 ? getNutritionTotals(entries) : null,
    }
  }, [athleteProfile, dailyWellness?.hydrationMl, dailyWellness?.nutritionEntries, schedule, todayIso])

  const eventPreparationContext = useMemo(() => getCheckInPreparationContext({
    checkInTime: new Date(),
    checkouts,
    dailyWellness,
    event: selectedCheckInEvent,
    nutritionContext,
    nutritionHistory,
    schedule,
  }), [checkouts, dailyWellness, nutritionContext, nutritionHistory, schedule, selectedCheckInEvent])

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
      score: recommendation.score,
      soreness: checkIn.soreness,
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
          ? entry.eventId === selectedCheckInEvent.id
          : entry.date === todayIso,
      ),
    [history, isEditingToday, selectedCheckInEvent, todayIso],
  )

  const trendInsights = useMemo(
    () => getAthleteInsights({ history, checkouts, painReports, recoveryCompletions }),
    [checkouts, history, painReports, recoveryCompletions],
  )

  return {
    todayEvents,
    completedCheckoutEventIds,
    completedCheckInEventIds,
    currentTodayCheckInEvent,
    nextEvent,
    checkInEventOptions,
    selectedCheckInEvent,
    scheduleDrivenCheckIn,
    nutritionContext,
    eventPreparationContext,
    localRecommendation,
    recommendation,
    currentEntry,
    isCheckInSavedToday,
    trendInsights,
  }
}
