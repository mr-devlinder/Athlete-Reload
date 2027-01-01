// One line on why today's food goal is what it is.
import { capitalize, joinWords, theEvent, theEventShort } from './words'

const about = (kcal) => `about ${(Math.round(kcal / 50) * 50).toLocaleString('en-US')} kcal`

export function getFoodReason(day, { eaten = 0, goal = Infinity } = {}) {
  if (!day) return ''
  const { canceled, game, isTrimmed, moreThanDayOff, sessions, skipped } = day
  const done = sessions.filter(({ isDone }) => isDone)
  const extra = moreThanDayOff >= 75 ? `${about(moreThanDayOff)} more than a day off` : ''

  if (!sessions.length && !game && (canceled || skipped)) {
    const what = canceled ? `${capitalize(theEvent(canceled))} is canceled` : `You sat out ${theEventShort(skipped)}`
    return `${what}, so today is a normal day’s food.${eaten > goal ? ' What you’ve already eaten is fine, and it’ll help tomorrow.' : ''}`
  }
  if (game?.when === 'tomorrow') return `${capitalize(theEvent(game.event))} is tomorrow, so most of today’s extra is carbs. They’re what you’ll run on.`
  if (game?.when === 'yesterday' && !sessions.length) return `${capitalize(theEventShort(game.event))} yesterday took a lot out of you, so carbs stay high today to fill you back up.`
  if (done.length && done.length === sessions.length) return `${capitalize(joinWords(done.map(({ event, minutes }) => `${theEventShort(event)} was ${minutes} minutes`)))}${extra ? `, so that’s ${extra}` : ''}.`
  if (sessions.length) return `You’ve got ${joinWords(sessions.filter(({ isDone }) => !isDone).map(({ event }) => theEvent(event)))} ${done.length ? 'still to come' : 'today'}${extra ? `, so that’s ${extra}` : ''}.`
  if (isTrimmed) return 'Nothing’s planned, so this is a little less than usual. It goes back up as soon as you train.'
  return 'Nothing’s planned, so this is a normal day’s food. It goes up when you train.'
}
