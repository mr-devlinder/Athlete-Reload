// What a readiness score means for this athlete and this event: why, then what to do.
import { parseEventDateTime } from '../../utils/events'
import { areaLabel } from '../painTrail'
import { getBodyUse } from '../readiness/bodyUse'
import { capitalize, clock, daysApart, foodIdeas, pastEvent, pick, theEvent, theEventShort, timeUntil, whenIs } from './words'

const HOUR = 3_600_000

export function writePlan({ checkIn = {}, event, now = new Date(), profile, readiness }) {
  const start = event ? parseEventDateTime(event) : null
  const legs = getBodyUse(event, profile?.sport).legs >= 0.5
  const about = { event, left: start ? start - now : null, legs, name: event ? theEventShort(event) : 'your next session', now, profile, start }
  const facts = readiness.facts.slice(0, 2)
  const [first, second] = facts.map((fact) => sentences[fact.kind].why(fact, about))
  const why = first
    ? `${capitalize(second ? `${first}, and ${second}` : first)}.`
    : `${feelingGood(checkIn)} for ${event ? theEvent(event) : 'today'}${start ? ` ${whenIs(start, now)}` : ''}.`
  const todo = about.left < 0 ? `${capitalize(about.name)} has already started, so check out when you’re done.` : facts[0] ? sentences[facts[0].kind].todo(facts[0], about) : keepGoing(about)
  return {
    kinds: facts.map((fact) => fact.kind),
    // For where the event's name and time are already on screen.
    short: first ? why : feelingGood(checkIn, '.'),
    todo: [todo, facts[0]?.kind !== 'pain' && painNote(checkIn, legs)].filter(Boolean).join(' '),
    why,
  }
}

// Any pain gets a mention, even when it isn't what the plan is about. A small ache in the
// legs is left out before a session that barely uses them.
function painNote({ pain, painMap }, legs) {
  const painful = Object.entries(painMap ?? {}).filter(([, severity]) => Number(severity) > 0)
  const [area] = painful.filter(([id, severity]) => legs || Number(severity) >= 4 || !/hip|quad|hamstring|knee|calf|ankle|foot/.test(id)).sort((first, second) => second[1] - first[1])[0] ?? []
  if (!area && (painful.length || !(Number(pain) > 0))) return ''
  return `Tell your coach about your ${area ? areaLabel(area).toLowerCase() : 'pain'}, and stop if it gets worse.`
}

function feelingGood({ energy, sleep }, ending = ', so you’re set') {
  if (Number(sleep) >= 7.5 && Number(energy) >= 4) return `You slept ${Number(sleep)} hours and your energy is good${ending}`
  return ending === '.' ? '' : 'Nothing you’ve logged is holding you back'
}

const outOf = (value, most) => `${value} out of ${most}`

const sentences = {
  training: {
    why: ({ at, difficulty, event, inLegs, minutes }, { legs, now, start }) => {
      const name = pastEvent(event, at, now)
      const size = minutes ? `${minutes} minutes` : ''
      if (start && daysApart(at, start) === 0) return `${name}${size ? ` (${size})` : ''} is still ${legs && inLegs ? 'in your legs' : 'with you'}`
      return `${name}${size ? ` was ${size}${difficulty ? ` at ${outOf(difficulty, 10)} effort` : ''}` : ' took a lot out of you'}`
    },
    todo: (fact, { left, legs, name, now }) => (left != null && left > 3 * HOUR && left < 14 * HOUR
      ? `You’ve got ${timeUntil(left)} until ${name}, so eat well and ${legs ? 'stay off your feet' : 'take it easy'} when you can.`
      : pick([
          `Give yourself ten extra minutes to warm up for ${name}.`,
          legs ? `Your legs may take a while to wake up, so start ${name} slower than usual.` : `Loosen up your shoulders and start ${name} a bit lighter than usual.`,
        ], now)),
  },
  feel: {
    why: ({ answer, value }) => ({
      energy: `your energy is ${outOf(value, 5)}`,
      fatigue: `you said you’re tired (${outOf(value, 5)})`,
      ready: value >= 3 ? 'you only feel kind of ready' : 'you said you don’t feel ready',
      stress: `you’re stressed (${outOf(value, 5)})`,
    })[answer],
    todo: ({ answer }, { left, name, now, profile }) => {
      if (answer === 'stress') return `Take five quiet minutes to yourself before ${name}.`
      if (left != null && left > 0 && left < 3 * HOUR) return `Have ${foodIdeas('snack', profile, now)} now and take the first ten minutes of ${name} easy.`
      return `Take the first ten minutes of ${name} easy and build from there.`
    },
  },
  pain: {
    why: ({ area, days, severity, windowDays }) => (days > 2 ? `your ${area} has hurt on ${days} of the last ${windowDays} days` : `your ${area} is at ${outOf(severity, 10)}`),
    todo: ({ area }, { name }) => `Tell your coach or trainer about your ${area} before ${name}, and stop if it gets worse.`,
  },
  illness: {
    why: () => 'you’re feeling sick',
    todo: (fact, { name }) => `Tell your coach or a parent today. If you feel worse, skip ${name}.`,
  },
  sleep: {
    why: ({ hours, owed }) => (owed ? 'you’ve had a few short nights in a row' : hours != null ? `you only got ${hours} hours of sleep` : 'you didn’t sleep well'),
    todo: (fact, { left, name, now }) => (left != null && left >= 4 * HOUR && now.getHours() >= 11 && now.getHours() < 15
      ? `A 30-minute nap this afternoon would help. Be up at least an hour before ${name}.`
      : `Ease into ${name}, and get to bed early tonight.`),
  },
  muscles: {
    why: ({ heavy, value }) => (heavy ? `your legs feel heavy (${outOf(value, 5)})` : `you’re sore (${outOf(value, 5)})`),
    todo: (fact, { legs, name, now }) => pick(legs ? [
      `Walk or bike easy for five minutes before you warm up for ${name}.`,
      `Start warming up for ${name} ten minutes early and keep the first sprints short.`,
    ] : [
      `Warm your shoulders and arms up slowly before ${name}.`,
      `Give yourself a few easy reps before ${name} gets hard.`,
    ], now),
  },
  fuel: {
    why: ({ calories, sinceSession }) => (sinceSession ? 'you haven’t logged any food since your last session' : calories ? `you’ve only logged ${Math.round(calories)} calories today` : 'you haven’t logged much water today'),
    todo: ({ calories, sinceSession }, { left, name, now, profile, start }) => {
      if (!calories && !sinceSession) return `Have a big glass of water now and another before ${name}.`
      if (left == null || left < 1.5 * HOUR) return `Have ${foodIdeas('snack', profile, now)} now. Save the real meal for after ${name}.`
      return `Eat ${foodIdeas(now.getHours() < 10 ? 'breakfast' : 'meal', profile, now)} by ${clock(Math.max(now.getTime() + HOUR / 2, start - 3 * HOUR))}.`
    },
  },
}

function keepGoing({ left, legs, name, now, start }) {
  if (left == null) return 'Train as planned today.'
  if (daysApart(now, start) > 0) return `Get a normal night’s sleep before ${name}.`
  if (left > 3 * HOUR) return pick(legs ? [
    `Go about your day like normal and save your legs for ${name}.`,
    `Stay off your feet when you can, so you’re fresh for ${name}.`,
  ] : [
    `Go about your day like normal and eat like you usually would before ${name}.`,
    `Nothing special to do before ${name}. Keep your water bottle close.`,
  ], now)
  if (left > HOUR) return `Pack your bag now so you’re not rushing before ${name}.`
  return `Warm up the way you always do. ${capitalize(name)} is in ${timeUntil(left)}.`
}

// Short labels for lists and charts. They are saved, so they read from the event's day.
export function reasonLabel(fact) {
  if (fact.kind === 'training') return `${capitalize(theEvent(fact.event).replace(/^(your|the) /, ''))} ${before(fact.hours)}`
  if (fact.kind === 'feel') return { energy: 'Low energy', fatigue: 'Tired', ready: 'Didn’t feel ready', stress: 'Stressed' }[fact.answer]
  if (fact.kind === 'pain') return fact.days > 2 ? `${capitalize(fact.area)}: ${fact.days} of the last ${fact.windowDays} days` : `${capitalize(fact.area)} pain`
  if (fact.kind === 'illness') return 'Feeling sick'
  if (fact.kind === 'sleep') return fact.owed ? 'Several short nights' : fact.hours != null ? `Short sleep (${fact.hours} hr)` : 'Poor sleep'
  if (fact.kind === 'muscles') return fact.heavy ? 'Heavy legs' : 'Sore muscles'
  return fact.sinceSession ? 'No food since the last session' : fact.calories ? 'Not much food yet' : 'Not much water yet'
}

function before(hours) {
  if (hours < 1.5) return 'right before'
  if (hours < 20) return `${Math.round(hours)} hours earlier`
  if (hours < 40) return 'the day before'
  return `${Math.round(hours / 24)} days before`
}
