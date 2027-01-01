import { dropImpossibleNutrients } from '../../../supabase/functions/_shared/nutrientLimits'
import { getHydrationResult } from '../../domain/nutrition/hydration'
import { getNutritionTotals } from '../../lib/nutrition'
import { fluidOuncesToMilliliters } from '../../utils/units'

export function normalizeWellnessUnits(wellness = {}) {
  const hydrationMl = Number(wellness.hydrationMl ?? fluidOuncesToMilliliters(wellness.hydrationOz) ?? 0)
  return {
    ...wellness,
    ...(wellness.nutritionEntries && { nutritionEntries: wellness.nutritionEntries.map(dropImpossibleNutrients) }),
    // Days saved before water was rounded can hold a speck that shows as 0.
    hydrationMl: hydrationMl < 1 ? 0 : hydrationMl,
  }
}

export function getHydrationStatus(hydrationMl, profile = {}, schedule = [], date) {
  const result = getHydrationResult({
    profile,
    schedule,
    date,
    currentLoggedMl: hydrationMl,
    hasLogs: Number(hydrationMl) > 0,
  })
  if (result.status === 'on_track') return 'Good'
  if (result.status === 'building') return 'Okay'
  if (result.status === 'below_context') return 'Poor'
  return 'Unknown'
}

export function getMealNutritionBreakdown(entries = []) {
  const mealNames = ['Breakfast', 'Lunch', 'Dinner', 'Snack']

  return Object.fromEntries(mealNames.flatMap((meal) => {
    const mealEntries = entries.filter((entry) => String(entry.meal ?? '').toLowerCase() === meal.toLowerCase())
    if (mealEntries.length === 0) return []

    return [[meal === 'Snack' ? 'Snacks' : meal, {
      items: mealEntries.map((entry) => entry.name).filter(Boolean),
      loggedItems: mealEntries.length,
      totals: getNutritionTotals(mealEntries),
    }]]
  }))
}
