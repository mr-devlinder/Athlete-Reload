// Which card Today shows, and when. The words come from domain/voice.
import { format } from 'date-fns'
import { estimatePlannedMinutes, isEventActionable, parseEventDateTime } from '../utils/events'
import { evaluateSafety } from './safety'
import { writeCheckout } from './voice/checkout'
import { betweenSessions, checkOut, dayOff, doneForToday, during, lastHour, mainMeal, mealsAhead, nothingRightNow, sleepIn, smallBreakfast, startsEarly, tonight } from './voice/day'
import { recoverToday } from './voice/updates'
import { GET_HELP, GO_LIGHT, STOP } from './voice/safety'
import { clock as clockTime, eventTitle } from './voice/words'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const PARTICIPATION_NONE = 'Did not participate'

const stamp = (value) => value == null || value === '' ? NaN : new Date(value).getTime()
const positive = (value) => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null
const timeLabel = (at) => format(at, 'h:mm a')
const plannedDuration = (event) => (positive(event.plannedMinutes ?? event.expectedDuration) ?? estimatePlannedMinutes(event.load)) * MINUTE
const tookPart = (checkout) => (checkout?.participation ?? checkout?.completionLevel) !== PARTICIPATION_NONE

function getCheckoutEnd(checkout, eventStart) {
  const explicitEnd = stamp(checkout.endedAt ?? checkout.finishedAt ?? checkout.completedAt)
  if (Number.isFinite(explicitEnd)) return explicitEnd
  const start = eventStart ?? parseEventDateTime({ date: checkout.date, time: checkout.eventTime })?.getTime()
  const minutes = positive(checkout.actualMinutes)
  if (Number.isFinite(start) && minutes != null) return start + minutes * MINUTE
  return stamp(checkout.createdAt)
}

function getSafety(plan, checkouts) {
  const findings = checkouts.flatMap((checkout) => evaluateSafety(checkout))
  const status = plan?.status ?? plan?.safety?.status
  const urgent = plan?.override || checkouts.some(({ heatSymptoms = [] }) =>
    heatSymptoms.some((symptom) => ['Chest pain', 'Fainted', 'Unusual shortness of breath'].includes(symptom)))
  if (urgent) return GET_HELP
  if (plan?.headNote) return { title: STOP.title, detail: plan.headNote }
  if (plan?.redFlag || status === 'stop_and_seek_help' || findings.some(({ severity }) => severity === 'stop')) return STOP
  // Being exhausted after a hard session is normal, and it's when food advice matters most.
  if (findings.some(({ id }) => id === 'moderate-high-pain')) return GO_LIGHT
  return null
}

// An optional nap has to fit between noon and 4 PM, well clear of both sessions.
function latestNap(end, nextStart, now) {
  const at = (hour) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour).getTime()
  const by = Math.min(nextStart - 3 * HOUR, at(16))
  return Math.max(now.getTime(), end + 90 * MINUTE, at(12)) + 30 * MINUTE <= by ? by : null
}

/** Today's local-time timeline. Schedule uses date/time; checkout logs match by eventId. */
export function getTimedCards({ now = new Date(), schedule = [], checkouts = [], history = [], athleteProfile, plan = null } = {}) {
  const profile = athleteProfile ?? {}
  const clock = new Date(now)
  const day = format(clock, 'yyyy-MM-dd')
  const at = clock.getTime()
  const midnight = new Date(`${day}T00:00:00`).getTime()
  const tomorrow = new Date(clock.getFullYear(), clock.getMonth(), clock.getDate() + 1).getTime()
  const evening = new Date(`${day}T18:00:00`).getTime()
  const phases = []
  const add = (key, event, start, end, window, content) => {
    const from = Math.max(start, midnight)
    const to = Math.min(end, tomorrow)
    if (from >= to) return
    phases.push({ from, to, card: { id: `${day}:${event?.id ?? 'day'}:${key}`, window, ...content } })
  }

  const eventById = new Map(schedule.filter((event) => event.id != null).map((event) => [event.id, event]))
  const logged = new Map(checkouts.filter((entry) => entry.eventId != null).map((entry) => [entry.eventId, entry]))
  const timed = schedule.filter(isEventActionable)
    .map((event) => ({ event, start: parseEventDateTime(event)?.getTime(), checkout: logged.get(event.id) ?? checkouts.find(({ id }) => id && id === event.checkoutId) }))
    .filter(({ start }) => Number.isFinite(start))
    .sort((a, b) => a.start - b.start)
  const sessions = timed.filter(({ event }) => event.date === day)
  const nextDay = timed.find(({ start, checkout }) => start >= tomorrow && !checkout)
  const completed = sessions.map(({ event, start, checkout }) => ({ event, checkout, end: checkout && getCheckoutEnd(checkout, start) }))
  // A checkout still belongs to the timeline if its schedule event was removed or the session crossed midnight.
  const matched = new Set(completed.map(({ checkout }) => checkout).filter(Boolean))
  const pastSessions = checkouts.filter((entry) => !matched.has(entry)).map((checkout) => {
    const event = eventById.get(checkout.eventId) ?? { id: checkout.eventId ?? checkout.id, title: checkout.title, type: checkout.plannedType }
    return { checkout, event, end: getCheckoutEnd(checkout, parseEventDateTime(event)?.getTime()) }
  }).filter(({ end }) => end <= at)
  completed.push(...pastSessions.filter(({ end }) => end >= midnight))
  const occurred = completed.filter(({ checkout, end }) => checkout && end >= midnight && end <= at)
  const done = occurred.filter(({ checkout }) => tookPart(checkout)).sort((a, b) => a.end - b.end)
  const pending = sessions.filter(({ checkout }) => !checkout)
  const tonightStart = Math.max(evening, ...pending.map(({ event, start }) => start + plannedDuration(event) + HOUR), ...done.map(({ end }) => end + HOUR))
  const correctionFor = (event) => {
    const correction = history.find((entry) => entry.eventId === event.id)?.correction
    return correction && `readiness was ${correction.to}, not ${correction.from}. ${correction.because}`
  }
  const said = { now: clock, profile }

  // Sick or hurt changes what the rest of today is for, from the moment it was said.
  const canceled = schedule.filter((event) => event.date === day && event.canceledAt && ['sick', 'hurt'].includes(event.cancelReason)).sort((a, b) => a.canceledAt.localeCompare(b.canceledAt)).at(-1)
  const upNext = pending.find(({ start }) => start > at)
  if (canceled) add('recover', canceled, Math.max(stamp(canceled.canceledAt), midnight), upNext ? upNext.start - 3 * HOUR : tonightStart, 'Now', recoverToday({ canceled, next: nextDay, now: clock, pending: upNext }))

  if (!pending.length && !done.length && !canceled) {
    const last = pastSessions.filter(({ checkout, end }) => tookPart(checkout) && midnight - end < 3 * 24 * HOUR).sort((a, b) => b.end - a.end)[0]
    add('rest-day', null, midnight, evening, 'Day off', dayOff({ ...said, last, next: nextDay }))
  }
  add('tonight', null, tonightStart, tomorrow, 'Tonight', tonight({ ...said, next: nextDay }))

  for (const [index, session] of sessions.entries()) {
    const { event, start, checkout } = session
    const about = { ...said, event, start }
    const prev = sessions[index - 1]
    const next = sessions[index + 1]
    const prevEnd = prev && !prev.checkout ? prev.start + plannedDuration(prev.event) : midnight
    const lastDone = done.findLast(({ end }) => end <= start)
    const after = lastDone ? Math.max(prevEnd, Math.min(start - HOUR, lastDone.end + HOUR)) : prevEnd
    if (startsEarly(start) && !lastDone) {
      if (index === 0) add('day-start', event, midnight, start - 90 * MINUTE, 'Overnight', sleepIn(about))
      add('early', event, Math.max(after, start - 90 * MINUTE), start, 'Before', smallBreakfast(about))
    } else {
      // The wait after a checkout has its own card.
      if (!lastDone) add('pre-8h', event, Math.max(after, index === 0 ? midnight : start - 8 * HOUR), start - 3 * HOUR, 'Until then', mealsAhead(about))
      add('pre-3h', event, Math.max(after, start - 3 * HOUR), start - HOUR, '3 hours before', mainMeal(about))
      add('pre-1h', event, Math.max(after, start - HOUR), start, 'Last hour', lastHour(about))
    }
    if (checkout) continue
    const plannedEnd = start + plannedDuration(event)
    add('in-session', event, start, Math.min(plannedEnd, next?.start ?? tomorrow), 'During', during({ end: plannedEnd, event }))
    add('checkout', event, plannedEnd, Math.min(next ? next.start - HOUR : tomorrow, Math.max(plannedEnd + HOUR, evening)), 'After', checkOut({ event }))
  }

  for (const session of done) {
    const { event, checkout, end } = session
    const next = sessions.find(({ start, checkout: other, event: candidate }) => candidate !== event && start >= end && tookPart(other))
    const nextDone = Math.min(...done.filter((item) => item.end > end).map((item) => item.end))
    const after = Math.min(end + HOUR, next?.start ?? tomorrow, nextDone)
    const { todo, why } = writeCheckout({ ...said, checkout, end, event, next: next ?? nextDay })
    add('just-finished', event, end, after, 'Just finished', { title: why.replace(/\.$/, ''), detail: todo })
    if (next) add('between', next.event, after, next.start - 3 * HOUR, 'Between sessions', betweenSessions({ napBy: latestNap(end, next.start, clock), next: next.event, nextStart: next.start, now: clock }))
    else add('recovery', event, after, Math.min(nextDone, tonightStart), 'Later today', doneForToday({ ...said, event, next: nextDay }))
  }

  phases.sort((a, b) => a.from - b.from)
  const active = phases.filter(({ from, to }) => from <= at && at < to).at(-1)
  // Safety comes before food, naps and everything else, including what's later.
  const safety = getSafety(plan, occurred.map(({ checkout }) => checkout))
  if (safety) {
    const eventId = (pending.find(({ start }) => start >= at) ?? done.at(-1))?.event.id ?? 'day'
    return { current: { id: `${day}:${eventId}:safety`, window: 'Safety', ...safety }, later: [], earlier: [] }
  }
  const row = ({ from, card }) => ({ time: card.window === 'Day off' ? 'All day' : timeLabel(from), title: card.title, detail: card.detail })
  return {
    current: active?.card ?? { id: `${day}:day:rest`, window: 'Now', ...nothingRightNow({ now: clock, next: timed.find(({ start }) => start > at) }) },
    // Checking out is something to do once it's over, not a plan for later.
    later: phases.filter(({ card, from }) => from > at && card.window !== 'After').map(row),
    // Don't turn expired suggestions into a history of things the athlete never did.
    earlier: done.map(({ event, checkout, end }) => ({
      time: timeLabel(end),
      title: eventTitle(event),
      detail: [checkout.actualMinutes && `${checkout.actualMinutes} minutes`, checkout.difficulty && `effort ${checkout.difficulty} out of 10`, correctionFor(event)].filter(Boolean).join(', ') || `Finished at ${clockTime(end)}`,
    })),
  }
}
