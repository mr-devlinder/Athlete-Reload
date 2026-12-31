// The lines on Today's timeline. Each one is about this athlete's own day.
import { isCompetition } from '../../utils/events'
import { proteinText } from './checkout'
import { capitalize, clock, daysApart, eventTitle, foodIdeas, mealName, pastEvent, pick, theEvent, theEventShort, timeUntil, whenIs } from './words'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

export const startsEarly = (start) => new Date(start).getHours() < 9

const weightOf = (profile) => (Number(profile?.weightKg) > 0 ? Number(profile.weightKg) : null)

// The hours before an early start: sleep, not a plan.
export const sleepIn = ({ event, start }) => ({
  title: `${eventTitle(event)} is at ${clock(start)}`,
  detail: `Sleep as long as you can. Being up by ${clock(start - 90 * MINUTE)} is early enough.`,
})

export const smallBreakfast = ({ event, now, profile, start }) => ({
  title: 'Eat something small',
  detail: `${capitalize(theEvent(event))} is at ${clock(start)}, too early for a real breakfast. Have ${foodIdeas('snack', profile, now)} around ${clock(start - 45 * MINUTE)} with some water, and eat properly when you’re back.`,
})

export function mealsAhead({ event, now, start }) {
  const meal = start - 3 * HOUR
  const name = capitalize(theEvent(event))
  return {
    title: `${eventTitle(event)} is at ${clock(start)}`,
    detail: mealName(meal) === 'breakfast'
      ? `${name} is at ${clock(start)}, so make breakfast your big meal and finish it by ${clock(meal + HOUR / 2)}.`
      : pick([
          `Eat like normal until then. Make ${mealName(meal)} at ${clock(meal)} your main meal before ${theEventShort(event)}.`,
          `Your main meal before ${theEventShort(event)} is ${mealName(meal)} at ${clock(meal)}. Keep a water bottle with you until then.`,
        ], now),
  }
}

export function mainMeal({ event, now, profile, start }) {
  const weight = weightOf(profile)
  const carbs = isCompetition(event) && weight ? ` Aim for ${weight}–${weight * 2} g of carbs.` : ''
  return {
    title: `Eat before ${theEventShort(event)}`,
    detail: `Have ${foodIdeas(new Date(start - 3 * HOUR).getHours() < 10 ? 'breakfast' : 'meal', profile, now)} now, so it’s settled by ${clock(start)}.${carbs}`,
  }
}

export const lastHour = ({ event, now, profile, start }) => ({
  title: `Get ready for ${theEventShort(event)}`,
  detail: pick([
    `If you’re hungry, have ${foodIdeas('snack', profile, now)}. Start warming up by ${clock(start - 20 * MINUTE)}.`,
    `Sip some water and be warming up by ${clock(start - 20 * MINUTE)}. ${capitalize(foodIdeas('snack', profile, now))} is plenty if you’re hungry.`,
  ], now),
})

export const during = ({ end, event }) => ({
  title: eventTitle(event),
  detail: `You should be done around ${clock(end)}.`,
})

export const checkOut = ({ event }) => ({
  title: `How was ${theEvent(event)}?`,
  detail: `Check out while it’s fresh. What you should eat and do next depends on how hard ${theEventShort(event)} was.`,
})

export function betweenSessions({ napBy, next, now, nextStart }) {
  const meal = Math.max(now.getTime() + 30 * MINUTE, nextStart - 3 * HOUR)
  return {
    title: `${timeUntil(nextStart - now).replace(/^./, (letter) => letter.toUpperCase())} until ${theEvent(next)}`,
    detail: napBy ? `There’s time for a 30-minute nap if you’re sleepy, up by ${clock(napBy)} at the latest. Eat a real meal around ${clock(meal)}.` : `Eat a real meal by ${clock(meal)}.`,
  }
}

export function doneForToday({ event, next, now, profile }) {
  return {
    title: 'You’re done for today',
    detail: `${pick(['Take it easy', 'Put your feet up'], now)} after ${theEvent(event)}. Have ${proteinText(profile, now)} with dinner.${next ? ` Next is ${theEvent(next.event)} ${whenIs(next.start, now)}.` : ''}`,
  }
}

export function tonight({ next, now, profile }) {
  const tomorrow = next && daysApart(now, next.start) === 1 ? next : null
  if (!tomorrow) return {
    title: 'Wind down',
    detail: next ? `Nothing tomorrow, so sleep in if you can. Next is ${theEvent(next.event)} ${whenIs(next.start, now)}.` : 'Nothing planned tomorrow, so sleep in if you can.',
  }
  const early = startsEarly(tomorrow.start)
  const game = isCompetition(tomorrow.event)
  const wake = Math.min(tomorrow.start - (early ? 1.5 : 3) * HOUR, new Date(tomorrow.start).setHours(8, 0, 0, 0))
  const bed = clock(wake - 8 * HOUR)
  return {
    title: `${eventTitle(tomorrow.event)} is tomorrow at ${clock(tomorrow.start)}`,
    detail: [
      early || game ? `Make dinner count: ${foodIdeas('meal', profile, now)}.` : '',
      early ? `Pack your bag tonight and be in bed by ${bed}.` : `Be in bed by ${bed}.`,
      game ? 'If nerves keep you up, put your phone in another room and read something.' : '',
    ].filter(Boolean).join(' '),
  }
}

export function dayOff({ last, next, now }) {
  const minutes = Number(last?.checkout?.actualMinutes)
  const tired = Number(last?.checkout?.postFatigue) >= 4 || Number(last?.checkout?.postSoreness) >= 4 || minutes >= 75
  const before = last ? `${capitalize(pastEvent(last.event, last.end, now))}${minutes ? ` was ${minutes} minutes` : ' is behind you'}, so ${tired ? 'a walk is plenty' : 'move around a bit if you feel like it'}.` : ''
  const after = next ? `${capitalize(theEvent(next.event))} is ${whenIs(next.start, now)}${daysApart(now, next.start) === 1 ? ', so eat well tonight' : ''}.` : ''
  return { title: 'Day off', detail: ['Nothing planned today.', before, after].filter(Boolean).join(' ') }
}

export const nothingRightNow = ({ next, now }) => ({
  title: next ? `${eventTitle(next.event)} is next` : 'You’re all caught up',
  detail: next ? `It’s ${whenIs(next.start, now)}, ${timeUntil(next.start - now)} from now.` : 'Nothing else is planned today.',
})
