// What to say once a session is checked out: how it went, then what to do next.
import { areaLabel } from '../painTrail'
import { calculateAge } from '../age'
import { getPitchingRest } from './pitching'
import { isCompetition } from '../../utils/events'
import { amountOf, capitalize, clock, daysApart, foodIdeas, theEvent, timeUntil, whenIs } from './words'

const HOUR = 3_600_000
const known = (value) => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null

export const athleteAge = (profile, now) => calculateAge(profile?.dateOfBirth, now) ?? known(profile?.age)

// Brief leaves out the next event, for where it's already on screen.
export function writeCheckout({ brief = false, checkout, event, end, fed = false, next, now = new Date(), profile = {} }) {
  const skipped = (checkout.participation ?? checkout.completionLevel) === 'Did not participate'
  if (skipped) return { todo: next ? `Next up is ${theEvent(next.event)} ${whenIs(next.start, now)}.` : 'Nothing else is planned, so rest up.', why: `You sat out ${theEvent(event)}.` }
  return { todo: [worsePain(checkout), restArm(checkout, profile, now), checkout.cramping ? 'You cramped, so have some water and something salty.' : '', fed ? rest({ brief, checkout, end: end ?? now.getTime(), next, now }) : eat({ brief, checkout, end: end ?? now.getTime(), event, next, now, profile })].filter(Boolean).join(' '), why: howItWent(checkout, event) }
}

function howItWent(checkout, event) {
  const minutes = known(checkout.actualMinutes)
  const effort = known(checkout.difficulty)
  const wiped = Number(checkout.postFatigue) >= 4
  const sore = Number(checkout.postSoreness) >= 4
  const left = wiped && sore ? 'you’re wiped and sore' : wiped ? 'you’re wiped' : sore ? 'you’re already sore' : checkout.postFatigue != null && Number(checkout.postFatigue) <= 1 ? 'you’ve still got plenty left' : ''
  const joiner = left ? `, and ${left}` : ''
  if (checkout.participation === 'Stopped early') return `You stopped ${theEvent(event)} early${minutes ? ` after ${minutes} minutes` : ''}${joiner}.`
  if (!minutes && !effort) return `${capitalize(theEvent(event))} is done${joiner}.`
  const feel = effort == null ? 'full' : effort >= 9 ? 'all-out' : effort >= 7 ? 'hard' : effort >= 5 ? 'solid' : 'light'
  return `That was ${amountOf(event, minutes, feel)}${joiner}.`
}

function worsePain(checkout) {
  if (!checkout.newPain && !/worse/i.test(checkout.painChange ?? '')) return ''
  const [area] = Object.entries(checkout.painMap ?? {}).filter(([, severity]) => Number(severity) > 0).sort((first, second) => second[1] - first[1])[0] ?? []
  return `Tell your trainer about your ${area ? areaLabel(area).toLowerCase() : 'pain'} today.`
}

function restArm({ sportWorkload }, profile, now) {
  const pitches = Number(sportWorkload?.pitches) || 0
  const days = getPitchingRest(pitches, athleteAge(profile, now))
  return days ? `You threw ${pitches} pitches, so don’t pitch for ${days} day${days === 1 ? '' : 's'}.` : ''
}

function eat({ brief, checkout, end, event, next, now, profile }) {
  const gap = next ? next.start - end : Infinity
  const left = next ? next.start - now : Infinity
  const nextName = next && theEvent(next.event)
  if (left < 1.5 * HOUR) return `${capitalize(nextName)} is in ${timeUntil(left)}, so have ${foodIdeas('snack', profile, now)} and some water now. Save the big meal for after${proteinText(profile, now, ', with')}.`

  const lead = now - end > 2 * HOUR ? 'If you haven’t eaten since, do it now' : 'Eat in the next hour'
  const meal = `${lead}: ${foodIdeas(now.getHours() < 10 ? 'breakfast' : 'meal', profile, now)}${proteinText(profile, now, ', with')}.`
  if (!next) return `${meal} Nothing else is planned, so take the rest of the day easy.`
  if (daysApart(now, next.start) === 0) {
    const carbs = gap < 4 * HOUR && isHard(event, checkout) && isHard(next.event) ? hourlyCarbs(profile, now) : ''
    return `${meal} ${brief ? (carbs ? `Then get ${carbs} until you start again.` : '') : `${capitalize(nextName)} is at ${clock(next.start)}${carbs ? `, so get ${carbs} until then` : ''}.`}`.trim()
  }
  return `${meal} ${rest({ brief, checkout, end, next, now })}`
}

// What's left to do once food is taken care of.
function rest({ brief, checkout, end, next, now }) {
  if (!next) return 'Nothing else is planned, so take the rest of the day easy.'
  if (daysApart(now, next.start) === 0) return brief ? 'You’ve eaten, so get off your feet for a while.' : `${capitalize(theEvent(next.event))} is at ${clock(next.start)}, so rest until then.`
  const soon = next.start - end < (Number(checkout.postFatigue) >= 4 ? 24 : 14) * HOUR
  if (brief) return soon ? 'You’ve got a quick turnaround, so get to bed on time tonight.' : 'You’ve got time to recover, so take the rest of the day easy.'
  return `${capitalize(theEvent(next.event))} is ${whenIs(next.start, now)}, ${soon ? 'so get to bed on time tonight' : 'so you’ve got time to recover'}.`
}

export function proteinText(profile, now, lead = '') {
  const age = athleteAge(profile, now)
  const weight = known(profile?.weightKg)
  const amount = age != null && age < 18 ? '20–40 g of protein' : age != null && weight ? `${Math.round(weight * 0.25)}–${Math.round(weight * 0.4)} g of protein` : 'some protein'
  return `${lead} ${amount}`.replace(/^ /, '')
}

// Adult figures, so only for adults.
function hourlyCarbs(profile, now) {
  const weight = known(profile?.weightKg)
  return athleteAge(profile, now) >= 18 && weight ? `about ${Math.round(weight * 1.1)}–${Math.round(weight * 1.2)} g of carbs per hour` : ''
}

export const isHard = (event = {}, checkout = {}) => Number(checkout?.difficulty) >= 7 || /high/i.test(event?.load ?? '')
  || isCompetition({ type: event?.type ?? checkout?.plannedType })
