// One line when something the athlete adds or changes moves the rest of the day.
import { format } from 'date-fns'
import { capitalize, clock, eventTitle, eventWord, joinWords, theEvent, theEventShort, whenIs } from './words'

const mealWord = (meal) => (meal === 'Snack' ? 'a snack' : String(meal ?? 'food').toLowerCase())
const mealsIn = (food) => joinWords([...new Set(food.map((item) => mealWord(item.meal)))])

// Beside an old score: "You added breakfast."
export function describeLateChange({ changed, event, food, schedule, sessions, water }) {
  if (food.length) return `You added ${mealsIn(food)}.`
  if (water.length) return 'You added water.'
  if (sessions.length) return `You checked out of ${theEventShort(schedule.find((item) => item.id === sessions[0].eventId) ?? sessions[0])} after this.`
  return changed ? `You changed it to ${eventWord(event)} at ${clock(new Date(`${event.date}T${event.time}`))}.` : ''
}

export function describeIntake(before, after) {
  const were = new Set((before?.nutritionEntries ?? []).map((item) => item.id))
  const added = (after.nutritionEntries ?? []).filter((item) => !were.has(item.id))
  if (added.length) return `You added ${mealsIn(added)} from ${format(new Date(added.at(-1).loggedAt), 'h:mm a')}.`
  const kept = new Set((after.nutritionEntries ?? []).map((item) => item.id))
  const removed = (before?.nutritionEntries ?? []).filter((item) => !kept.has(item.id))
  if (removed.length) return `You removed ${mealsIn(removed)}.`
  const drinks = after.mealTiming?.waterEntries ?? []
  if (drinks.length > (before?.mealTiming?.waterEntries ?? []).length && drinks.at(-1).addedAt) return `You added water from ${format(new Date(drinks.at(-1).loggedAt), 'h:mm a')}.`
  return JSON.stringify(before?.nutritionEntries) === JSON.stringify(after.nutritionEntries) ? '' : 'You changed what you ate.'
}

export function describeEventChange(before, after, start, now) {
  if (!before.canceledAt && after.canceledAt) return `${capitalize(theEvent(after))} is canceled.`
  if (before.canceledAt && !after.canceledAt) return `${capitalize(theEvent(after))} is back on.`
  if (before.type !== after.type || before.eventSubtype !== after.eventSubtype) return `That’s ${theEvent(after)} now.`
  if (before.date !== after.date || before.time !== after.time) return `${capitalize(theEvent(after))} is ${whenIs(start, now)} now.`
  if (Number(before.expectedDuration) !== Number(after.expectedDuration)) return `${capitalize(theEvent(after))} is ${after.expectedDuration} minutes now.`
  return ''
}

export const describeCheckoutChange = (event) => `You changed your checkout for ${theEventShort(event)}.`

// "You added breakfast from 6:30 AM. Final vs Northside is 83 now, was 78."
export function writeUpdate({ calories, cause, score }) {
  // Logging a little food can lower a score that assumed nothing. Say so, so it doesn't read as a penalty.
  const isPartial = score && score.to < score.from && /^You added/.test(cause)
  return [
    cause,
    score && `${eventTitle(score.event)} is ${score.to} now, was ${score.from}.`,
    isPartial && 'That’s from what’s logged so far, so add anything you missed today.',
    calories && `Today’s food goal is ${calories.to.toLocaleString('en-US')} kcal, was ${calories.from.toLocaleString('en-US')}.`,
  ].filter(Boolean).join(' ')
}

// After canceling because of being sick or hurt, today is about that.
export function recoverToday({ canceled, next, now, pending }) {
  const sick = canceled.cancelReason === 'sick'
  const what = theEventShort(canceled)
  const later = pending ? `${capitalize(theEvent(pending.event))} is still on at ${clock(pending.start)}. Tell your coach how you feel before you decide.` : ''
  const after = !pending && next ? `Next is ${theEvent(next.event)} ${whenIs(next.start, now)}.` : ''
  return {
    title: sick ? 'Rest today' : 'Give it a rest today',
    detail: [
      sick ? `You’re sick, so skipping ${what} was the right call. Drink water through the day, eat what you can and get to bed early.` : `You’re hurt, so skipping ${what} was the right call. Log where it hurts on Body, and show your trainer before you train again.`,
      later || after,
    ].filter(Boolean).join(' '),
  }
}
