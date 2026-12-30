import { format } from 'date-fns'
import { isEventActionable, parseEventDateTime, getEventDisplayName, estimatePlannedMinutes } from '../utils/events'
import { calculateAge } from './age'
import { GET_HELP_MESSAGE } from './readiness/readinessScore'
import { evaluateSafety } from './safety'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const FOOD = 'food'
const WATER = 'water'
const REST = 'rest'
const PARTICIPATION_NONE = 'Did not participate'

const task = (kind, label) => ({ kind, label })
const water = () => task(WATER, 'I drank water')
const rest = () => task(REST, 'Take a quiet break')
const stamp = (value) => value == null || value === '' ? NaN : new Date(value).getTime()
const positive = (value) => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null
const timeLabel = (at) => format(at, 'h:mm a')
const plannedDuration = (event) => (positive(event.plannedMinutes ?? event.expectedDuration) ?? estimatePlannedMinutes(event.load)) * MINUTE
const isHard = (event = {}, checkout = {}) => Number(checkout.difficulty) >= 7
  || /high/i.test(checkout.plannedLoad ?? event.load ?? '')
  || /game|match|tournament|race/i.test(event.type ?? checkout.plannedType ?? '')

function athleteAge(profile, now) {
  return calculateAge(profile.dateOfBirth, now) ?? positive(profile.age)
}

function proteinLabel(profile, now) {
  const age = athleteAge(profile, now)
  if (age != null && age < 18) return 'Include about 20–40 g protein at your next meal.'
  const weight = positive(profile.weightKg)
  if (age != null && weight != null) {
    const grams = (factor) => Math.round(weight * factor)
    return `Aim for about ${grams(0.25)}–${grams(0.40)} g protein after exercise.`
  }
  return 'Include a protein source at your next meal.'
}

function foodExamples(profile) {
  const preferences = String(profile.dietaryPreferences ?? '').toLowerCase()
  if ([profile.allergies, profile.foodAllergies].some((value) => Array.isArray(value) ? value.length > 0 : Boolean(value))) {
    return { meal: 'foods you already know are safe for your allergies', snack: 'a familiar, allergy-safe carb snack' }
  }
  const diet = preferences.includes('halal') && preferences.includes('kosher') ? 'halal- and kosher-compliant'
    : preferences.includes('halal') ? 'halal' : preferences.includes('kosher') ? 'kosher' : ''
  // Plant-based examples also work for vegetarian, dairy-free and gluten-free diets;
  // for restricted products the athlete still needs to check ingredients and preparation.
  return {
    meal: diet ? `rice and beans prepared to fit your ${diet} needs` : 'rice and beans',
    snack: diet ? `a banana or another familiar ${diet} carb snack` : 'a banana or applesauce',
  }
}

function prepCard(event, key, profile) {
  const name = getEventDisplayName(event)
  const { meal, snack } = foodExamples(profile)
  if (key === 'pre-1h') {
    const sport = `${event.type ?? ''} ${name} ${profile.sport ?? ''}`
    const focus = /swim/i.test(sport) ? 'Use your usual poolside warm-up.'
      : /run|track|sprint|cycl|ride/i.test(sport) ? 'Build up gradually in your usual warm-up.'
        : /soccer|basketball|football|hockey|volleyball|rugby|lacrosse/i.test(sport) ? 'Start with easy movement before your usual drills.'
          : 'Stick with your usual warm-up.'
    return {
      window: '1 hr before', title: `Get ready for ${name}`,
      detail: `If you need a top-up, stick to a small, familiar snack like ${snack}. ${focus}`,
      tasks: [task(FOOD, 'Have a small snack if needed'), task(WATER, 'Sip water')],
    }
  }
  if (key === 'pre-3h') return {
    window: '3 hrs before', title: `Fuel for ${name}`,
    detail: `Have a familiar meal with carbs and some protein, such as ${meal}. Drink water and give yourself time to digest.`,
    tasks: [task(FOOD, 'I ate before training'), water()],
  }
  const dayStart = key === 'day-start'
  return {
    window: dayStart ? 'This morning' : '8 hrs before', title: `Plan ahead for ${name}`,
    detail: `Keep your usual meals and water breaks. Pack a familiar snack and a water bottle${isHard(event) ? ' for this harder session' : ''}.`,
    tasks: [task('prep', 'Pack a snack'), water()],
  }
}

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
  if (urgent) return { title: 'Get help now', detail: GET_HELP_MESSAGE }
  if (plan?.redFlag || plan?.headNote || status === 'stop_and_seek_help' || findings.some(({ severity }) => severity === 'stop')) {
    return {
      title: 'Pause and get checked',
      detail: plan?.headNote || 'Pause planned activity and share what you reported with a coach, parent, athletic trainer or qualified professional.',
    }
  }
  if (status === 'limit' || findings.some(({ severity }) => severity === 'limit')) return {
    title: 'Keep it light', detail: 'Rest and check in with your coach or athletic trainer before increasing activity.',
  }
  return null
}

function postCard(session, next, profile, now, between = false) {
  const { event, checkout, end } = session
  const name = getEventDisplayName(event)
  const { meal } = foodExamples(profile)
  const gap = next ? next.start - end : Infinity
  const hard = isHard(event, checkout) || positive(checkout?.actualMinutes) >= 90
  const adult = athleteAge(profile, now) >= 18
  const weight = positive(profile.weightKg)
  const rapid = hard && gap < 4 * HOUR && next && isHard(next.event)
  const carbs = rapid && adult && weight != null ? ` For a short turnaround between hard sessions, roughly ${Math.round(weight * 1.1)}–${Math.round(weight * 1.2)} g of carbs per hour is a starting range if tolerated.` : ''
  const rightAfter = !between
  const light = gap < 90 * MINUTE
  const fuel = light ? `Start with a familiar carb snack like ${foodExamples(profile).snack}; save the larger meal until after the next session.`
    : `Have a meal or snack with carbs and protein, such as ${meal}.`
  const fatigue = Number(checkout?.postFatigue) >= 4 || Number(checkout?.postSoreness) >= 4
  const napStart = Math.max(end + 90 * MINUTE, new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime())
  const napEndsBy = Math.min(next ? next.start - 75 * MINUTE : Infinity, new Date(now.getFullYear(), now.getMonth(), now.getDate(), 16).getTime())
  const nap = between && Math.max(now.getTime(), napStart) + 30 * MINUTE <= napEndsBy
  return {
    window: rightAfter ? 'Just finished' : 'Between sessions',
    title: rightAfter ? `Refuel after ${name}` : `Recover before ${getEventDisplayName(next.event)}`,
    detail: [
      fuel,
      rightAfter && (light ? proteinLabel(profile, now).replace('after exercise', 'at your next meal') : proteinLabel(profile, now)),
      carbs.trim(),
      next && `${getEventDisplayName(next.event)} starts at ${timeLabel(next.start)}.`,
      fatigue && 'You logged high fatigue or soreness, so keep this break easy.',
      nap && `If you feel sleepy, try an optional 30-minute nap ${now < napStart ? `from ${timeLabel(napStart)} ` : ''}and finish by ${timeLabel(napEndsBy)}.`,
    ].filter(Boolean).join(' '),
    tasks: [task(FOOD, light ? 'Have a familiar carb snack' : 'I ate after the session'), water(), rest(), ...(nap ? [task('nap', 'Log my nap')] : [])],
  }
}

/** Today's local-time timeline. Schedule uses date/time; checkout logs match by eventId. */
export function getTimedCards({ now = new Date(), schedule = [], checkouts = [], athleteProfile: profile, plan = null } = {}) {
  const athleteProfile = profile ?? {}
  const clock = new Date(now)
  const day = format(clock, 'yyyy-MM-dd')
  const at = clock.getTime()
  const midnight = new Date(`${day}T00:00:00`).getTime()
  const tomorrow = new Date(clock.getFullYear(), clock.getMonth(), clock.getDate() + 1).getTime()
  const evening = new Date(`${day}T18:00:00`).getTime()
  const phases = []
  const add = (key, event, start, end, content) => {
    const from = Math.max(start, midnight)
    const to = Math.min(end, tomorrow)
    if (from >= to) return
    phases.push({ from, to, card: { id: `${day}:${event?.id ?? (event ? getEventDisplayName(event) : 'day')}:${key}`, ...content } })
  }

  const eventById = new Map(schedule.filter((event) => event.id != null).map((event) => [event.id, event]))
  const logged = new Map(checkouts.filter((entry) => entry.eventId != null).map((entry) => [entry.eventId, entry]))
  const sessions = schedule.filter((event) => isEventActionable(event) && event.date === day)
    .map((event) => ({ event, start: parseEventDateTime(event)?.getTime(), checkout: logged.get(event.id) ?? checkouts.find(({ id }) => id && id === event.checkoutId) }))
    .filter(({ start }) => Number.isFinite(start))
    .sort((a, b) => a.start - b.start)
  const completed = sessions.map(({ event, start, checkout }) => ({ event, checkout, end: checkout && getCheckoutEnd(checkout, start) }))
  // A checkout still belongs to the timeline if its schedule event was removed or the session crossed midnight.
  const matched = new Set(completed.map(({ checkout }) => checkout).filter(Boolean))
  for (const checkout of checkouts.filter((entry) => !matched.has(entry))) {
    const event = eventById.get(checkout.eventId) ?? { id: checkout.eventId ?? checkout.id, title: checkout.title, type: checkout.plannedType }
    const end = getCheckoutEnd(checkout, parseEventDateTime(event)?.getTime())
    if (end >= midnight && end <= at) completed.push({ event, checkout, end })
  }
  const occurred = completed.filter(({ checkout, end }) => checkout && end >= midnight && end <= at)
  const done = occurred.filter(({ checkout }) => (checkout.participation ?? checkout.completionLevel) !== PARTICIPATION_NONE)
    .sort((a, b) => a.end - b.end)
  const pending = sessions.filter(({ checkout }) => !checkout)
  const tonightStart = Math.max(evening, ...pending.map(({ event, start }) => start + plannedDuration(event) + HOUR), ...done.map(({ end }) => end + HOUR))

  if (!pending.length && !done.length) add('rest-day', null, midnight, evening, {
    window: 'Rest day', title: 'Keep a steady rhythm', detail: 'Keep your usual meals, water and rest. There’s no training to fuel for today.',
    tasks: [task(FOOD, 'Eat regular meals'), water(), rest()],
  })
  add('tonight', null, tonightStart, tomorrow, {
    window: 'Tonight', title: 'Set up a good night’s sleep', detail: 'Have your usual evening meal, drink water and give yourself time to wind down.',
    tasks: [task(FOOD, 'I ate dinner'), water(), task(REST, 'Start winding down')],
  })

  for (const [index, session] of sessions.entries()) {
    const { event, start, checkout } = session
    const prev = sessions[index - 1]
    const next = sessions[index + 1]
    const prevEnd = prev && !prev.checkout ? prev.start + plannedDuration(prev.event) : midnight
    const lastDone = done.findLast(({ end }) => end <= start)
    const after = lastDone ? Math.max(prevEnd, Math.min(start - HOUR, lastDone.end + HOUR)) : prevEnd
    const prepStart = lastDone ? start - 3 * HOUR : start - 8 * HOUR
    if (index === 0 && !lastDone) add('day-start', event, midnight, start - 8 * HOUR, prepCard(event, 'day-start', athleteProfile))
    add('pre-8h', event, Math.max(after, prepStart), start - 3 * HOUR, prepCard(event, 'pre-8h', athleteProfile))
    add('pre-3h', event, Math.max(after, start - 3 * HOUR), start - HOUR, prepCard(event, 'pre-3h', athleteProfile))
    add('pre-1h', event, Math.max(after, start - HOUR), start, prepCard(event, 'pre-1h', athleteProfile))
    if (checkout) continue
    const plannedEnd = start + plannedDuration(event)
    add('in-session', event, start, Math.min(plannedEnd, next?.start ?? tomorrow), {
      window: 'During', title: getEventDisplayName(event), detail: 'Your session is scheduled now. Check out when you finish.', tasks: [],
    })
    add('checkout', event, plannedEnd, Math.min(next ? next.start - HOUR : tomorrow, Math.max(plannedEnd + HOUR, evening)), {
      window: 'After session', title: `Check out of ${getEventDisplayName(event)}`, detail: 'Log how it went to update your recovery guidance.', tasks: [],
    })
  }

  for (const session of done) {
    const { event, end } = session
    const next = sessions.find(({ start, checkout, event: candidate }) => candidate !== event && start >= end
      && (checkout?.participation ?? checkout?.completionLevel) !== PARTICIPATION_NONE)
    const nextDone = Math.min(...done.filter((item) => item.end > end).map((item) => item.end))
    const after = Math.min(end + HOUR, next?.start ?? tomorrow, nextDone)
    add('just-finished', event, end, after, postCard(session, next, athleteProfile, clock))
    if (next) add('between', next.event, after, next.start - 3 * HOUR, postCard(session, next, athleteProfile, clock, true))
    else add('recovery', event, after, Math.min(nextDone, tonightStart), {
      window: 'Later today', title: `Recover after ${getEventDisplayName(event)}`,
      detail: 'Keep your next meal and water break, and give yourself some downtime.', tasks: [task(FOOD, 'Eat a regular meal'), water(), rest()],
    })
  }

  const fallback = { id: `${day}:day:rest`, window: 'Today', title: 'Take a quiet break', detail: 'Keep up with regular meals, water and rest.', tasks: [water(), rest()] }
  phases.sort((a, b) => a.from - b.from)
  const active = phases.filter(({ from, to }) => from <= at && at < to).at(-1)
  // Safety takes precedence over fueling, nap and prep guidance, including later previews.
  const safety = getSafety(plan, occurred.map(({ checkout }) => checkout))
  if (safety) {
    const eventId = (pending.find(({ start }) => start >= at) ?? done.at(-1))?.event.id ?? 'day'
    return { current: { id: `${day}:${eventId}:safety`, window: 'Safety', ...safety, tasks: [] }, later: [], earlier: [] }
  }
  const row = ({ from, card }) => ({ time: card.window === 'Rest day' ? 'All day' : timeLabel(from), title: card.title, detail: card.detail })
  return {
    current: active?.card ?? fallback,
    later: phases.filter(({ from }) => from > at).map(row),
    // Don't turn expired suggestions into a history of things the athlete never did.
    earlier: done.map(({ event, checkout, end }) => ({
      time: timeLabel(end),
      title: getEventDisplayName(event),
      detail: ['Checkout saved', checkout.actualMinutes && `${checkout.actualMinutes} minutes`, checkout.difficulty && `Effort ${checkout.difficulty}/10`].filter(Boolean).join(' · '),
    })),
  }
}
