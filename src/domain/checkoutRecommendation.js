import { parseEventDateTime } from '../utils/events'
import { createStructuredRecommendation } from './contracts'
import { evaluateSafety, hasStopFinding } from './safety'
import { writeCheckout } from './voice/checkout'
import { STOP } from './voice/safety'
import { calculateSessionLoad } from './workload'

// How much a session took out of the athlete, and what to do about it.
export function getCheckoutRecommendation(checkout = {}, event = {}, nextEvent = null, { now = new Date(), profile } = {}) {
  const findings = evaluateSafety(checkout)
  const stop = hasStopFinding(findings)
  const worsenedPain = checkout.newPain || /worse/i.test(checkout.painChange ?? '')
  const score = stop ? 25 : Math.max(35, Math.min(96,
    94
      - Math.max(0, Number(checkout.difficulty) - 6) * 4
      - Math.max(0, Number(checkout.postFatigue) - 2) * 7
      - Math.max(0, Number(checkout.postSoreness) - 2) * 6
      - (worsenedPain ? 18 : 0)
      - (checkout.movementChanged ? 12 : 0),
  ))
  const nextStart = nextEvent && parseEventDateTime(nextEvent)
  const start = parseEventDateTime(event)
  const end = start ? Math.min(now.getTime(), start.getTime() + (Number(checkout.actualMinutes) || 0) * 60_000) : now.getTime()
  const next = nextStart > now ? { event: nextEvent, start: nextStart.getTime() } : null

  return createStructuredRecommendation({
    score,
    label: stop ? STOP.title : score < 55 ? 'Needs real recovery' : score < 75 ? 'Take it easy' : 'Recovering fine',
    message: stop ? { todo: STOP.detail, why: '' } : writeCheckout({ checkout, end, event, next, now, profile }),
    redFlag: stop,
    safetyFindings: findings,
    sessionLoad: calculateSessionLoad(checkout.actualMinutes, checkout.difficulty),
    status: stop ? 'stop_and_seek_help' : score < 55 ? 'limit' : score < 80 ? 'adjust' : 'ready',
    tone: stop || score < 55 ? 'danger' : score < 75 ? 'caution' : 'ready',
  }, { answeredInputs: 8, baselineSampleSize: 0 })
}
