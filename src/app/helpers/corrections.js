// A score is worked out from what was known at check-in. When something about that day is
// filled in or fixed later, the score is worked out again. The one first shown is kept too.
import { scoreReadiness } from '../../domain/readiness/readinessScore'
import { bands, READINESS_VERSION } from '../../domain/readiness/weights'
import { modernType } from '../../data/sports'
import { wasLoggedLate } from '../../domain/nutrition/eatenAt'
import { describeLateChange } from '../../domain/voice/updates'
import { parseEventDateTime } from '../../utils/events'
import { getReadinessContext } from './readiness'

const DAY = 86_400_000

export function getCorrectedHistory(data) {
  return data.history.map((entry) => correct(entry, data))
}

function correct(entry, data) {
  const plan = entry.recommendation
  // Scores from before this was tracked, or from an older model, stay as they are.
  if (!plan?.scoredAt || plan.readinessVersion !== READINESS_VERSION || plan.override || !entry.eventId) return entry
  const event = data.schedule.find((item) => item.id === entry.eventId)
  if (!event) return entry
  // A check-in belongs to the day it was made for, even if the event has moved since.
  const asCheckedIn = { ...event, date: entry.date, time: entry.eventTime || event.time, type: modernType(entry.session || event.type, event.activityKey).type }
  const asItWas = event.date === entry.date ? event : asCheckedIn
  const start = parseEventDateTime(asItWas)
  if (!start) return entry

  const scoredAt = new Date(plan.scoredAt)
  const day = data.nutritionHistory.find((item) => item.date === entry.date)
  const isNews = (item) => wasLoggedLate(item) && new Date(item.addedAt) > scoredAt && new Date(item.loggedAt) <= start
  const food = (day?.nutritionEntries ?? []).filter(isNews)
  const water = (day?.mealTiming?.waterEntries ?? []).filter(isNews)
  const sessions = data.checkouts.filter((item) => item.eventId !== entry.eventId && new Date(item.recommendation?.savedAt ?? item.createdAt) > scoredAt
    && start - new Date(`${item.date}T12:00:00`) < 7 * DAY && startOf(item, data.schedule) < start)
  const changed = asItWas.type !== asCheckedIn.type || asItWas.time !== asCheckedIn.time
  if (!food.length && !water.length && !sessions.length && !changed) return entry

  const late = new Set([...food, ...water])
  const before = score(entry, asCheckedIn, start, day, data, {
    // A checkout that was edited still has what it said at first. One added later wasn't there at all.
    checkouts: data.checkouts.flatMap((item) => (!sessions.includes(item) ? [item] : item.recommendation?.original && new Date(item.createdAt) <= scoredAt ? [{ ...item, ...item.recommendation.original }] : [])),
    known: (item) => !late.has(item),
  })
  const after = score(entry, asItWas, start, day, data, { checkouts: data.checkouts, known: () => true })
  const from = Math.round(Number(entry.score))
  const to = Math.max(0, Math.min(100, from + after - before))
  if (to === from) return entry
  const band = bands.find((item) => to >= item.min)
  return {
    ...entry,
    correction: { because: describeLateChange({ changed, event: asItWas, food, sessions, schedule: data.schedule, water }), from, to },
    recommendation: { ...plan, label: plan.redFlag ? plan.label : band.words, score: to, tone: plan.redFlag ? plan.tone : band.tone },
    score: to,
  }
}

const startOf = (checkout, schedule) => parseEventDateTime(schedule.find((event) => event.id === checkout.eventId)) ?? new Date(`${checkout.date}T12:00:00`)

function score(entry, event, start, day, data, { checkouts, known }) {
  const had = (item) => known(item) && (!item.loggedAt || new Date(item.loggedAt) <= start)
  const waterEntries = day?.mealTiming?.waterEntries ?? []
  const left = waterEntries.filter((item) => !had(item)).reduce((total, item) => total + Number(item.amountMl), 0)
  const context = getReadinessContext({
    ...data,
    checkouts,
    dailyWellness: day && { ...day, hydrationMl: Math.max(0, Number(day.hydrationMl ?? 0) - left), mealTiming: { ...day.mealTiming, waterEntries: waterEntries.filter(had) }, nutritionEntries: (day.nutritionEntries ?? []).filter(had) },
    event,
    now: start,
    todayIso: entry.date,
  })
  return scoreReadiness({ ...context, checkIn: entry }).score
}
