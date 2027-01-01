import { getHydrationTarget, getNutritionTargets } from '../../lib/nutrition'

// Gathers what the readiness score reads, beyond the check-in's own answers.
export function getReadinessContext({ athleteProfile, checkouts = [], dailyWellness, event, history = [], now, painIssues = [], painReports = [], recoveryCompletions = [], schedule = [], todayIso }) {
  const events = new Map(schedule.map((item) => [item.id, item]))
  const loggedToday = dailyWellness?.date === todayIso ? dailyWellness : null

  return {
    athleteProfile,
    checkouts: checkouts.map((entry) => ({ ...entry, event: events.get(entry.eventId), eventTime: events.get(entry.eventId)?.time })),
    event,
    history,
    now,
    nutrition: {
      calorieTarget: getNutritionTargets(athleteProfile, schedule, todayIso, checkouts).calories,
      entries: loggedToday?.nutritionEntries ?? [],
      waterEntries: loggedToday?.mealTiming?.waterEntries ?? [],
      hydrationMl: loggedToday?.hydrationMl ?? 0,
      waterTargetMl: getHydrationTarget(athleteProfile, schedule, todayIso, checkouts),
    },
    painIssues,
    painReports,
    routineCompletions: recoveryCompletions,
    schedule,
    sport: athleteProfile?.sport,
  }
}
