// The lines on Today's list. The top card already says what the next event is and when, so
// these only say what to do.
import { isDrainingEvent } from '../nutrition/dailyEnergy'
import { getBodyUse } from '../readiness/bodyUse'
import { isCompetition } from '../../utils/events'
import { proteinText } from './checkout'
import { clock, daysApart, eventWord, foodIdeas, mealName, pastEvent, capitalize, pick, theEvent, theEventShort } from './words'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

export const startsEarly = (start) => new Date(start).getHours() < 9

export const weightOf = (profile) => (Number(profile?.weightKg) > 0 ? Number(profile.weightKg) : null)

export const log = (meal) => ({ meal, type: 'log' })

// Which meal a clock time belongs to in the food log.
export function mealAt(time) {
  const hour = new Date(time).getHours()
  return hour < 11 ? 'Breakfast' : hour < 16 ? 'Lunch' : 'Dinner'
}

// The hours before an early start: sleep, not a plan.
export const sleepIn = ({ start }) => ({
  title: 'Sleep as long as you can',
  detail: `Being up by ${clock(start - 90 * MINUTE)} is early enough.`,
})

export const smallBreakfast = ({ now, profile, snack, start }) => (snack
  ? { title: 'You’ve had something', detail: `That’s enough until ${clock(start)}. Eat a proper breakfast when you’re back.` }
  : { title: 'Eat something small', detail: `It’s too early for a real breakfast. Have ${foodIdeas('snack', profile, now)} around ${clock(start - 45 * MINUTE)} with some water, and eat properly when you’re back.` })

export function beforeMainMeal({ behind, event, meals, now, profile, start }) {
  const main = start - 3 * HOUR
  const name = theEventShort(event)
  if (mealName(main) === 'breakfast') return { title: 'Sleep in a little', detail: `Breakfast is your big meal before ${name}, so be up in time to finish it by ${clock(main + HOUR / 2)}.` }
  if (behind) return { action: log('Snack'), title: 'Have something now', detail: `That’s not much for a day like this. Have ${foodIdeas('snack', profile, now)} to hold you until ${clock(main)}.` }
  if (now.getHours() < 11 && !meals.some((meal) => meal.meal === 'Breakfast')) return { action: log('Breakfast'), title: 'Have a normal breakfast', detail: `Something like ${foodIdeas('breakfast', profile, now)}. Your big meal before ${name} comes later.` }
  return pick([
    { title: `Nothing to do until ${clock(main)}`, detail: 'Drink water through the day and go about it like normal.' },
    { title: `You’re clear until ${clock(main)}`, detail: 'Keep a water bottle with you and go about your day.' },
  ], now)
}

export function mainMeal({ ate, event, now, profile, start }) {
  const name = theEventShort(event)
  if (ate) return { title: `You’ve eaten for ${name}`, detail: `${ate.meal} at ${clock(new Date(ate.loggedAt))} will have settled by the time you start. Sip water until then.` }
  const weight = weightOf(profile)
  const carbs = weight && isDrainingEvent(event, profile) ? ` Aim for ${weight}–${weight * 2} g of carbs.` : ''
  return {
    title: `Eat before ${name}`,
    detail: `Have ${foodIdeas(new Date(start - 3 * HOUR).getHours() < 10 ? 'breakfast' : 'meal', profile, now)}, and finish by ${clock(start - 2 * HOUR)} so it settles.${carbs}`,
  }
}

export const lastHour = ({ event, now, profile, start }) => ({
  title: `Get ready for ${theEventShort(event)}`,
  detail: pick([
    `If you’re hungry, have ${foodIdeas('snack', profile, now)}. Start warming up by ${clock(start - 20 * MINUTE)}.`,
    `Sip some water and be warming up by ${clock(start - 20 * MINUTE)}. ${capitalize(foodIdeas('snack', profile, now))} is plenty if you’re hungry.`,
  ], now),
})

export const during = ({ end }) => ({
  title: `You should be done around ${clock(end)}`,
  detail: 'Check out when you finish, even if you stop early.',
})

// How the time after a session looks from earlier in the day.
export function eatAfter({ end, event, now, profile }) {
  const meal = mealAt(end).toLowerCase()
  const late = new Date(end).getHours() >= 21
  return {
    title: `Eat ${meal} after ${theEventShort(event)}`,
    detail: late ? `Keep it light this late, but still get ${proteinText(profile, now)}.` : `Something like ${foodIdeas(meal === 'breakfast' ? 'breakfast' : 'meal', profile, end, 2)}, with ${proteinText(profile, now)}.`,
  }
}

export const checkOut = ({ event }) => ({
  title: `How was ${theEvent(event)}?`,
  detail: `Check out while it’s fresh. What you should eat and do next depends on how hard ${theEventShort(event)} was.`,
})

export const betweenSessions = ({ legs, meal, napBy }) => (napBy
  ? { title: 'Rest, and nap if you can', detail: `There’s time for 30 minutes. Be up by ${clock(napBy)} at the latest.` }
  : { title: legs ? 'Stay off your feet' : 'Take a breather', detail: `You don’t need to do anything until you eat at ${clock(meal)}.` })

export const doneForToday = ({ event, now, profile }) => ({
  title: 'You’re done for today',
  detail: `${pick(['Take it easy', 'Put your feet up'], now)} after ${theEvent(event)}. Have ${proteinText(profile, now)} with dinner.`,
})

export function tonight({ next, now, profile }) {
  if (!next || daysApart(now, next.start) !== 1) return { title: 'Wind down', detail: 'Nothing is planned tomorrow, so sleep in if you can.' }
  const early = startsEarly(next.start)
  const game = isCompetition(next.event)
  const wake = Math.min(next.start - (early ? 1.5 : 3) * HOUR, new Date(next.start).setHours(7, 0, 0, 0))
  return {
    title: `Get ready for tomorrow’s ${eventWord(next.event)}`,
    detail: [
      early || game ? `Make dinner count: ${foodIdeas('meal', profile, now)}.` : '',
      `${early ? 'Pack your bag tonight and be' : 'Be'} in bed by ${clock(wake - 8 * HOUR)}.`,
      game ? 'If nerves keep you up, put your phone in another room and read something.' : '',
    ].filter(Boolean).join(' '),
  }
}

export function dayOffMorning({ last, now, profile }) {
  const legs = last && getBodyUse(last.event, profile?.sport).legs >= 0.5
  const minutes = Number(last?.checkout?.actualMinutes)
  const tired = Number(last?.checkout?.postFatigue) >= 4 || Number(last?.checkout?.postSoreness) >= 4 || minutes >= 75
  if (!last) return { title: 'Nothing to do today', detail: `Get outside or move a little if you feel like it.` }
  const before = `${capitalize(pastEvent(last.event, last.end, now))}${minutes ? ` was ${minutes} minutes` : ' is behind you'}`
  return tired
    ? { title: legs ? 'Let your legs recover' : 'Let yourself recover', detail: `${before}, so a walk is plenty. Have ${foodIdeas('breakfast', profile, now)} and take your time.` }
    : { title: 'Move a little', detail: `${before}, so you’ve got some energy left. A walk or an easy ride would feel good.` }
}

// From lunch on, a day off is about whatever comes next.
export function dayOffAfternoon({ next, now, profile }) {
  const isTomorrow = next && daysApart(now, next.start) === 1
  const weight = weightOf(profile)
  if (isTomorrow && isDrainingEvent(next.event, profile)) return {
    action: log('Lunch'),
    title: `Start eating for tomorrow’s ${eventWord(next.event)}`,
    detail: `Put pasta, rice, bread or potatoes in every meal and snack from lunch on.${weight ? ` That gets you to about ${weight * 6}–${weight * 8} g of carbs for the day.` : ''}`,
  }
  if (isTomorrow) return { title: 'Get ahead of tomorrow', detail: `Pack for ${theEventShort(next.event)} and fill your water bottle now, so tonight is free.` }
  return { action: { type: 'routine' }, title: 'Ten minutes of mobility', detail: 'With nothing on tomorrow either, it’s a good time to work on your hips and ankles.' }
}

export const nothingRightNow = ({ next, now }) => ({
  title: 'You’re all caught up',
  detail: next ? `Nothing to do until ${daysApart(now, next.start) === 0 ? clock(next.start) : 'tomorrow'}.` : 'Nothing else is planned today.',
})
