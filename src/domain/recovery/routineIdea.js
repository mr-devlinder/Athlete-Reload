// Which routine fits today, and why: what was just done, what's next, and what's sore.
import { getEventSport, getWorkedMuscles } from '../../data/sports'
import { isEventActionable, parseEventDateTime } from '../../utils/events'
import { capitalize, clock, daysApart, joinWords, pastEvent, theEvent, theEventShort, whenIs } from '../voice/words'

const HOUR = 3_600_000
const SORE = 4

const muscleWords = {
  abs: 'stomach', adductors: 'groin', calves: 'calves', chest: 'chest', deltoids: 'shoulders', feet: 'feet', forearm: 'forearms', gluteal: 'glutes', hamstring: 'hamstrings', 'hip-flexors': 'hips',
  'lower-back': 'lower back', neck: 'neck', obliques: 'sides', quadriceps: 'quads', tibialis: 'shins', trapezius: 'shoulders', triceps: 'arms', 'upper-back': 'upper back',
}
export const nameMuscles = (muscles) => joinWords([...new Set(muscles.map((muscle) => muscleWords[muscle] ?? muscle))])

export function getRoutineIdea({ checkouts = [], now = new Date(), painAreas = [], profile, schedule = [] }) {
  const sessions = schedule.filter(isEventActionable)
    .map((event) => ({ checkout: checkouts.find((item) => item.eventId === event.id), event, start: parseEventDateTime(event) }))
    .filter(({ start }) => start)
    .sort((first, second) => first.start - second.start)
  const next = sessions.find(({ checkout, start }) => start > now && !checkout)
  const last = sessions.findLast(({ checkout, start }) => start <= now && checkout && checkout.participation !== 'Did not participate' && now - start < 36 * HOUR)
  const about = (session) => getWorkedMuscles(getEventSport(session?.event, profile))
  const areas = (focus) => nameMuscles(focus)
  const skips = painAreas.length ? ` It skips your ${joinWords(painAreas.map((area) => area.replace('-', ' ')))}.` : ''
  const idea = (routineType, session, title, why) => ({ focus: about(session), routineType, title, why: `${why}${skips}` })

  if (next && next.start - now <= 3 * HOUR) {
    return idea('warm_up', next, `Warm up for ${theEventShort(next.event)}`, `${capitalize(theEvent(next.event))} starts at ${clock(next.start)}. Do this right before, to get your ${areas(about(next))} ready.`)
  }
  if (last && daysApart(last.start, now) === 0) {
    const minutes = Number(last.checkout.actualMinutes)
    return idea('session_recovery', last, `Loosen up after ${theEventShort(last.event)}`, `You just put ${minutes ? `${minutes} minutes` : 'work'} into your ${areas(about(last))}. These are slow and easy.`)
  }
  const sore = last && Math.max(Number(last.checkout.postSoreness), Number(last.checkout.postFatigue)) >= SORE
  if (sore) return idea('light_recovery', last, 'Keep it easy today', `${capitalize(pastEvent(last.event, last.start, now))} left you worn out, so this just gets your ${areas(about(last))} moving.`)
  if (next && daysApart(now, next.start) <= 1) {
    return idea('light_recovery', next, 'Stay loose', `${capitalize(theEvent(next.event))} is ${whenIs(next.start, now)}. This keeps your ${areas(about(next))} moving without tiring them out.`)
  }
  return idea('strength', next, 'Get stronger', `${next ? `${capitalize(theEvent(next.event))} isn’t until ${whenIs(next.start, now).replace(/^on /, '').replace(/ at .*/, '')}` : 'Nothing is planned'}, so you’ve got time to work on your ${areas(about(next))}.`)
}
