// Compares the day before and after a change, and says what moved. Quiet when nothing did.
import { getNutritionTargets } from '../../lib/nutrition'
import { writeUpdate } from '../../domain/voice/updates'
import { getEventChain } from './chain'
import { getCorrectedHistory } from './corrections'

const NOTICEABLE_POINTS = 2
const NOTICEABLE_KCAL = 50

export function describeUpdate({ after, always = false, before, cause, now = new Date() }) {
  if (!cause) return ''
  const score = upcomingScore(before, after, now) ?? correctedScore(before, after)
  const goal = (data) => getNutritionTargets(data.athleteProfile, data.schedule, data.todayIso, data.checkouts).calories
  const [from, to] = [goal(before), goal(after)]
  const calories = from && to && Math.abs(to - from) >= NOTICEABLE_KCAL ? { from, to } : null
  return score || calories || always ? writeUpdate({ calories, cause, score }) : ''
}

// The next event that can be scored both before and after.
function upcomingScore(before, after, now) {
  const old = getEventChain(before, now)
  for (const [id, item] of [...getEventChain(after, now)].sort(([first], [second]) => startOf(after, first).localeCompare(startOf(after, second)))) {
    const was = old.get(id)
    if (!item.plan || !was?.plan || item.plan.override) continue
    if (Math.abs(item.plan.score - was.plan.score) >= NOTICEABLE_POINTS) return { event: after.schedule.find((event) => event.id === id), from: was.plan.score, to: item.plan.score }
  }
  return null
}

const startOf = (data, id) => {
  const event = data.schedule.find((item) => item.id === id)
  return `${event?.date}T${event?.time}`
}

function correctedScore(before, after) {
  const old = new Map(getCorrectedHistory(before).map((entry) => [entry.id ?? entry.eventId, entry.score]))
  const moved = getCorrectedHistory(after).find((entry) => entry.correction && old.get(entry.id ?? entry.eventId) !== entry.score)
  return moved ? { event: after.schedule.find((event) => event.id === moved.eventId), from: moved.correction.from, to: moved.correction.to } : null
}
