import { getActivityDemandProfile, getDemandSummary } from '../domain/activityDemands'
import { evaluateSafety } from '../domain/safety'
import { summarizeRecentLoad } from '../domain/workload'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

export const RECOMMENDATION_SCHEMA_VERSION = 3

export function buildAthleteContext({
  athleteProfile = {},
  checkIn = null,
  checkout = null,
  event = null,
  generatedAt = new Date().toISOString(),
  nutritionContext = {},
  recentEvents = [],
  recentPainReports = [],
  scheduleContext = {},
  weather = null,
}) {
  const now = new Date(generatedAt)
  const eventDurationMinutes = positiveNumber(
    checkout?.actualMinutes ?? event?.plannedMinutes ?? event?.expectedDuration,
  )
  const intensity = parseIntensity(checkout?.difficulty ?? checkout?.actualIntensity ?? event?.loadLevel ?? event?.load)
  const weightKg = positiveNumber(athleteProfile.weightKg)
  const currentPain = normalizeCurrentPain(checkout ?? checkIn)
  const eventDate = getEventDate(event)
  const eventStartsInMinutes = eventDate ? Math.round((eventDate.getTime() - now.getTime()) / 60000) : null
  const resolvedWeather = weather ?? event?.weather ?? null
  const heat = getHeatContext(resolvedWeather, event)
  const freshness = {
    currentBody: freshnessOf(checkout?.createdAt ?? checkIn?.createdAt ?? checkIn?.date, now),
    nutrition: freshnessOf(nutritionContext.updatedAt ?? nutritionContext.date, now),
    weather: freshnessOf(resolvedWeather?.observedAt ?? resolvedWeather?.time, now),
  }
  const missing = [
    !weightKg && 'athlete weight',
    !eventDurationMinutes && 'event duration',
    !event?.type && !event?.eventType && 'event type',
    eventStartsInMinutes == null && 'event start time',
    nutritionContext.hasFoodLogs !== true && 'recent food',
    nutritionContext.hasHydrationLogs !== true && 'recent hydration',
  ].filter(Boolean)
  const activityDemand = getActivityDemandProfile({ sport: athleteProfile.sport, event, workload: checkout ?? {} })
  const safetyFindings = evaluateSafety(checkout ?? checkIn ?? {})
  const recentLoad = summarizeRecentLoad(recentEvents, now)
  const confidence = Math.round(Math.max(0.35, Math.min(0.98, 1 - missing.length * 0.08 + Math.min(0.2, recentEvents.length * 0.03))) * 100) / 100

  return {
    schemaVersion: RECOMMENDATION_SCHEMA_VERSION,
    generatedAt,
    athlete: compact({
      ageYears: positiveNumber(athleteProfile.ageYears ?? athleteProfile.age),
      goals: athleteProfile.goals,
      position: athleteProfile.position,
      sport: athleteProfile.sport,
      trainingStyle: athleteProfile.trainingStyle,
      unitSystem: athleteProfile.unitSystem ?? 'imperial',
      weightKg,
    }),
    event: compact({
      durationMinutes: eventDurationMinutes,
      environment: event?.environment,
      startsInMinutes: eventStartsInMinutes,
      surface: event?.surface,
      title: event?.title,
      type: event?.type ?? event?.eventType,
      intensity,
    }),
    current: compact({
      fatigue: numberOrNull(checkout?.postFatigue ?? checkIn?.fatigue),
      participation: checkout?.participation,
      pain: currentPain,
      sleepHours: numberOrNull(checkIn?.sleep),
      sleepQuality: numberOrNull(checkIn?.sleepQuality),
      soreness: numberOrNull(checkout?.postSoreness ?? checkIn?.soreness),
    }),
    currentState: compact({
      energy: numberOrNull(checkIn?.energy),
      fatigue: numberOrNull(checkout?.postFatigue ?? checkIn?.fatigue),
      illnessSymptoms: numberOrNull(checkIn?.illnessSymptoms),
      legHeaviness: numberOrNull(checkIn?.legHeaviness),
      pain: currentPain,
      sleepHours: numberOrNull(checkIn?.sleep),
      sleepQuality: numberOrNull(checkIn?.sleepQuality),
      soreness: numberOrNull(checkout?.postSoreness ?? checkIn?.soreness),
      stress: numberOrNull(checkIn?.stress),
    }),
    recentLoad,
    upcomingDemand: {
      profile: activityDemand,
      strongestDemands: getDemandSummary(activityDemand),
      eventCountToday: Number(scheduleContext?.sameDayEvents?.length ?? scheduleContext?.eventCountToday ?? 1),
    },
    safetyFindings,
    confidence,
    environment: heat,
    nutrition: compact({
      hasFoodLogs: nutritionContext.hasFoodLogs === true,
      hasHydrationLogs: nutritionContext.hasHydrationLogs === true,
      hydrationMl: nutritionContext.hasHydrationLogs === true ? numberOrNull(nutritionContext.hydrationMl) : null,
      mealBreakdown: nutritionContext.hasFoodLogs === true ? nutritionContext.mealBreakdown : null,
    }),
    recent: {
      events: recentEvents.slice(0, 7),
      painReports: recentPainReports.filter((report) => isFresh(report.createdAt ?? report.date, now, 14)).slice(0, 12),
      schedule: scheduleContext,
    },
    freshness,
    missing,
    targets: calculatePerformanceTargets({
      durationMinutes: eventDurationMinutes,
      heat,
      intensity,
      sweatRateMlPerHour: positiveNumber(athleteProfile.sweatRateMlPerHour),
      startsInMinutes: eventStartsInMinutes,
      weightKg,
    }),
  }
}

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

function normalizeCurrentPain(report = {}) {
  const painMap = Object.fromEntries(
    Object.entries(report?.painMap ?? {}).filter(([, severity]) => Number(severity) > 0),
  )
  return {
    areas: painMap,
    highestSeverity: Math.max(0, Number(report?.pain) || 0, ...Object.values(painMap).map(Number)),
    details: report?.painDetails ?? null,
    isNew: Boolean(report?.newPain),
  }
}

function getHeatContext(weather, event) {
  const temperatureC = numberOrNull(weather?.temperatureC ?? weather?.temperature)
  const environment = String(event?.environment ?? '').toLowerCase()
  return compact({
    available: temperatureC != null || Boolean(weather),
    indoor: environment.includes('indoor'),
    isHot: temperatureC != null && temperatureC >= 29,
    isWarm: temperatureC != null && temperatureC >= 23,
    temperatureC,
    wet: weather?.wet,
  })
}

function getEventDate(event) {
  if (!event?.date && !event?.eventDate) return null
  const value = `${event.date ?? event.eventDate}T${event.time ?? event.eventTime ?? '12:00'}:00`
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function freshnessOf(value, now) {
  if (!value) return 'missing'
  const age = now.getTime() - new Date(value).getTime()
  if (!Number.isFinite(age)) return 'unknown'
  if (age <= DAY_MS) return 'current'
  if (age <= 7 * DAY_MS) return 'recent'
  return 'historical'
}

function isFresh(value, now, days) {
  if (!value) return false
  const age = now.getTime() - new Date(value).getTime()
  return Number.isFinite(age) && age >= 0 && age <= days * DAY_MS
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

function numberOrNull(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function parseIntensity(value) {
  if (typeof value === 'string' && !Number.isFinite(Number(value))) {
    return { low: 3, moderate: 5, medium: 5, high: 8, maximum: 10 }[value.toLowerCase()] ?? 5
  }
  return clamp(positiveNumber(value) ?? 5, 1, 10)
}

function compact(value) {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined))
}
