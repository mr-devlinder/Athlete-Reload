import { millilitersToFluidOunces } from '../../../utils/units'

// The amount they've added most often, ignoring small top-ups. 16 oz or 500 mL until there is one.
export function usualWaterAmount(history = [], unitSystem = 'imperial') {
  const isMetric = unitSystem === 'metric'
  const counts = new Map()
  history.flatMap((day) => day.mealTiming?.waterEntries ?? []).forEach(({ amountMl }) => {
    const amount = Math.round(isMetric ? amountMl : millilitersToFluidOunces(amountMl))
    if (amount >= (isMetric ? 150 : 5)) counts.set(amount, (counts.get(amount) ?? 0) + 1)
  })
  return [...counts].sort((first, second) => second[1] - first[1])[0]?.[0] ?? (isMetric ? 500 : 16)
}
