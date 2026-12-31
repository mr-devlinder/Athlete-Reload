import { getHydrationTarget, getNutritionTargets } from '../../lib/nutrition'

// Gathers what the readiness score reads, beyond the check-in's own answers.
export function getReadinessContext({ athleteProfile, checkouts = [], dailyWellness, event, history = [], painIssues = [], painReports = [], recoveryCompletions = [], schedule = [], todayIso }) {
  const times = new Map(schedule.map((item) => [item.id, item.time]))
  const loggedToday = dailyWellness?.date === todayIso ? dailyWellness : null

  const actions = Object.values(loggedToday?.mealTiming?.cards ?? {})
  return {
    naps: actions.filter((item) => item.kind === 'nap' && item.minutes > 0),
    checkouts: checkouts.map((entry) => ({ ...entry, eventTime: times.get(entry.eventId) })),
    event,
    history,
    nutrition: {
      calorieTarget: getNutritionTargets(athleteProfile, schedule, todayIso).calories,
      entries: loggedToday?.nutritionEntries ?? [],
      waterEntries: loggedToday?.mealTiming?.waterEntries ?? [],
      hydrationMl: loggedToday?.hydrationMl ?? 0,
      waterTargetMl: getHydrationTarget(athleteProfile, schedule, todayIso),
    },
    painIssues,
    painReports,
    routineCompletions: recoveryCompletions,
    sport: athleteProfile?.sport,
  }
}
