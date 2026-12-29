export function calculatePerformanceTargets({
  durationMinutes,
  heat = {},
  intensity = 5,
  startsInMinutes = null,
  sweatRateMlPerHour = null,
  weightKg,
}) {
  const weight = positiveNumber(weightKg)
  const duration = positiveNumber(durationMinutes)
  const intensityFactor = clamp(Number(intensity) || 5, 1, 10) / 10
  const measuredSweatRate = positiveNumber(sweatRateMlPerHour)
  const duringLow = measuredSweatRate ? roundTo(measuredSweatRate * 0.8, 50) : null
  const duringHigh = measuredSweatRate ? roundTo(measuredSweatRate, 50) : null
  const preLow = weight ? roundTo(weight * 5, 50) : 300
  const preHigh = weight ? roundTo(weight * 7, 50) : 500
  const longOrHard = (duration ?? 0) >= 60 || intensityFactor >= 0.75
  const veryLong = (duration ?? 0) >= 90
  const carbBase = weight || 65
  const timeWindowHours = startsInMinutes == null ? null : startsInMinutes / 60
  const preCarbMultiplier = timeWindowHours != null && timeWindowHours <= 1 ? 0.5 : timeWindowHours != null && timeWindowHours >= 2 ? 1.5 : 1

  return {
    confidence: weight && duration ? 'event-context' : 'limited-context',
    hydration: {
      preEventMl: { low: preLow, high: preHigh, timing: 'about 2-4 hours before' },
      duringMlPerHour: measuredSweatRate && !(duration && duration < 45 && !heat.isHot)
        ? { low: duringLow, high: duringHigh }
        : null,
      electrolytesUseful: Boolean(veryLong || heat.isHot),
      note: measuredSweatRate
        ? 'Uses a measured sweat rate from comparable conditions; never drink enough to gain body mass during the event.'
        : 'No measured sweat rate is available. Use thirst, conditions, fluid access, and your familiar plan; do not force a numeric target.',
    },
    fueling: {
      preEventCarbsG: weight ? range(carbBase * preCarbMultiplier * 0.8, carbBase * preCarbMultiplier * 1.2, 5) : null,
      preEventProteinG: weight ? range(weight * 0.2, weight * 0.3, 5) : { low: 15, high: 25 },
      mealType: timeWindowHours != null && timeWindowHours <= 1 ? 'small familiar snack' : 'meal or substantial snack',
      duringCarbsGPerHour: longOrHard ? (veryLong ? { low: 30, high: 60 } : { low: 20, high: 40 }) : null,
    },
    recovery: {
      carbsG: weight && longOrHard ? range(weight * 0.8, weight * 1.2, 5) : null,
      proteinG: weight ? range(weight * 0.25, weight * 0.3, 5) : { low: 15, high: 25 },
      rehydrationMl: measuredSweatRate && duration
        ? range(measuredSweatRate * duration / 60 * 0.8, measuredSweatRate * duration / 60, 50)
        : null,
      rehydrationNote: measuredSweatRate
        ? 'This range uses measured sweat loss from comparable conditions and should be adjusted for fluid consumed during the event.'
        : 'Replace fluids gradually according to thirst, conditions, and known losses; the app cannot infer hydration status from a fluid log.',
    },
  }
}

function range(low, high, step) {
  return { low: roundTo(low, step), high: roundTo(high, step) }
}

function roundTo(value, step) {
  return Math.max(0, Math.round(Number(value) / step) * step)
}

function positiveNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : null
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}
