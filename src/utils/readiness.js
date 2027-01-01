// The plan for one event: the score, whether it's safe to go ahead, and what to say about it.
import { createStructuredRecommendation } from '../domain/contracts'
import { evaluateSafety, hasStopFinding } from '../domain/safety'
import { scoreReadiness } from '../domain/readiness/readinessScore'
import { writePlan } from '../domain/voice/plan'
import { GET_HELP, STOP } from '../domain/voice/safety'

const groupLabels = { training: 'Recent training', feel: 'How you feel', pain: 'Pain and injuries', illness: 'Illness', sleep: 'Sleep', muscles: 'Muscles', fuel: 'Food and water' }

// Head pain on its own keeps the normal plan: the score adds a fixed "tell someone" line.
function withoutHeadPain(checkIn) {
  const headache = (type) => type === 'Headache / dizziness'
  const painMap = Object.fromEntries(Object.entries(checkIn.painMap ?? {}).filter(([area]) => area !== 'head'))
  const onlyHead = checkIn.location === 'Head' && !Object.values(painMap).some((value) => Number(value) > 0)
  return {
    ...checkIn,
    painMap,
    painDetails: Object.fromEntries(Object.entries(checkIn.painDetails ?? {})
      .filter(([area]) => area !== 'head')
      .map(([area, detail]) => [area, headache(detail.painType) ? { ...detail, painType: null } : detail])),
    pain: onlyHead ? 0 : checkIn.pain,
    location: onlyHead ? null : checkIn.location,
    painType: onlyHead || headache(checkIn.painType) ? null : checkIn.painType,
  }
}

function hasRedFlag(reported) {
  const checkIn = withoutHeadPain(reported)
  const { hurtsWhen, location, pain, painType } = checkIn
  return hasStopFinding(evaluateSafety(checkIn)) ||
    (painType === 'Shooting' && pain >= 3) ||
    (painType === 'Instability' && pain >= 3) ||
    (painType === 'Swelling' && pain >= 4) ||
    (painType === 'Sharp / stabbing' && pain >= 5) ||
    (hurtsWhen === 'At rest' && pain >= 4) ||
    (location === 'Neck' && pain >= 2)
}

export function getRecommendation(checkIn, context = {}) {
  const readiness = scoreReadiness({ ...context, checkIn })
  const { override } = readiness
  const redFlag = override || hasRedFlag(checkIn)
  const label = override ? GET_HELP.title : redFlag ? STOP.title : readiness.words
  const message = override ? { todo: GET_HELP.detail, why: '' }
    : redFlag ? { todo: STOP.detail, why: '' }
      : writePlan({ checkIn, event: context.event, now: context.now, profile: context.athleteProfile, readiness })

  return createStructuredRecommendation({
    ask: readiness.ask,
    certainty: readiness.certainty,
    domains: readiness.groups.map((group) => ({ id: group.id, label: groupLabels[group.id], penalty: group.points })),
    headNote: readiness.headNote,
    label,
    message,
    override,
    readinessState: label,
    readinessVersion: readiness.version,
    reasons: readiness.reasons,
    redFlag,
    score: readiness.score,
    scoredAt: (context.now ?? new Date()).toISOString(),
    tone: redFlag ? 'danger' : readiness.tone,
  }, {
    answeredInputs: ['energy', 'sleep', 'sleepQuality', 'fatigue', 'soreness', 'stress', 'illnessSymptoms', 'pain']
      .filter((key) => checkIn[key] !== undefined && checkIn[key] !== null && checkIn[key] !== '').length,
    baselineSampleSize: Number(checkIn.baselineSampleSize ?? checkIn.baseline?.sampleSize ?? 0),
  })
}
