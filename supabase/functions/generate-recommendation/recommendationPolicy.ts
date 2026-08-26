export const RECOMMENDATION_EVIDENCE_VERSION = 'athlete-guidance-2026-08-22'
export const RECOMMENDATION_POLICY_VERSION = 'recommendation-policy-6.0.0'

export const EVIDENCE_SOURCES = Object.freeze({
  concussion: 'amsterdam-concussion-consensus-2023',
  hrv: 'athlete-hrv-review-2013',
  hydration: 'nata-fluid-replacement-2017',
  heat: 'nata-exertional-heat-illness-2015',
  illness: 'ioc-acute-respiratory-illness-2022',
  load: 'training-load-systematic-review-2016',
  nutrition: 'acsm-nutrition-performance-2016',
  reds: 'ioc-reds-2023',
  sleep: 'athlete-sleep-consensus-2021',
  subjectiveMonitoring: 'subjective-monitoring-review-2015',
})

const detailedRecommendationTypes = new Set(['check_in', 'post_checkout', 'recovery_plan'])
const supportedRequestTypes = new Set([
  'check_in',
  'mobility_routine',
  'post_checkout',
  'quick_checkin',
  'recovery_plan',
  'voice_extract',
  'voice_transcribe',
])

type FollowUpQuestion = {
  field: string
  prompt: string
  reason: string
}

export type RecommendationInputAssessment = {
  complete: boolean
  evidenceSourceIds: string[]
  missingFields: string[]
  policyVersion: string
  questions: FollowUpQuestion[]
}

export function assessRecommendationRequest(payload: any): RecommendationInputAssessment {
  const requestType = String(payload?.requestType ?? 'check_in')
  if (!supportedRequestTypes.has(requestType)) {
    return assessment([
      question('requestType', 'Choose a supported recommendation type.', 'The server cannot safely infer which decision is being requested.'),
    ], payload)
  }

  if (!detailedRecommendationTypes.has(requestType)) return assessment([], payload)

  const questions = ['post_checkout', 'recovery_plan'].includes(requestType)
    ? assessCheckout(payload?.checkout)
    : assessCheckIn(payload?.checkIn)

  if (!isDeterministicRecommendation(payload?.deterministicRecommendation)) {
    questions.unshift(question(
      'deterministicRecommendation',
      'Recalculate the on-device recommendation before requesting an AI explanation.',
      'The language model may explain a decision, but it may not originate the readiness or safety decision.',
    ))
  }

  return assessment(questions, payload)
}

export function applyDeterministicRecommendationGuard(aiRecommendation: any, deterministic: any) {
  if (!isDeterministicRecommendation(deterministic)) {
    throw new Error('A valid deterministic recommendation is required')
  }

  const safetyLocked = Boolean(deterministic.redFlag)
    || ['limit', 'stop_and_seek_help'].includes(String(deterministic.status ?? ''))
    || deterministic.label === 'Stop and Check In'
  const deterministicAvoid = stringArray(deterministic.avoid ?? deterministic.warnings)
  const aiAvoid = stringArray(aiRecommendation?.avoid)
  const avoid = [...new Set([...deterministicAvoid, ...aiAvoid])].slice(0, 6)

  return {
    ...aiRecommendation,
    action: safetyLocked
      ? String(deterministic.primaryAction?.instruction ?? deterministic.action ?? aiRecommendation?.action ?? '')
      : String(aiRecommendation?.action ?? deterministic.primaryAction?.instruction ?? deterministic.action ?? ''),
    avoid,
    breakdown: Array.isArray(deterministic.breakdown) ? deterministic.breakdown : [],
    contextFactors: stringArray(deterministic.contextFactors),
    decisionAuthority: 'deterministic',
    engineVersion: deterministic.engineVersion,
    evidenceSourceIds: getEvidenceSourceIds({ deterministicRecommendation: deterministic }),
    evidenceVersion: RECOMMENDATION_EVIDENCE_VERSION,
    focus: safetyLocked && Array.isArray(deterministic.focus) ? deterministic.focus : aiRecommendation?.focus,
    intensity: deterministic.intensity,
    label: deterministic.label,
    policyVersion: RECOMMENDATION_POLICY_VERSION,
    reasons: Array.isArray(deterministic.reasons) ? deterministic.reasons : [],
    reportSections: safetyLocked && Array.isArray(deterministic.reportSections)
      ? deterministic.reportSections
      : aiRecommendation?.reportSections,
    schemaVersion: Number(deterministic.schemaVersion) || 3,
    score: Math.max(0, Math.min(100, Math.round(Number(deterministic.score)))),
    status: deterministic.status,
    tone: deterministic.tone,
  }
}

export function getEvidenceSourceIds(payload: any) {
  const text = JSON.stringify({
    checkIn: payload?.checkIn,
    checkout: payload?.checkout,
    environment: payload?.athleteContext?.environment,
    safety: payload?.deterministicRecommendation?.safetyFindings,
  }).toLowerCase()
  const ids = new Set([EVIDENCE_SOURCES.load, EVIDENCE_SOURCES.sleep])
  if (payload?.athleteContext?.targets || payload?.nutritionContext) {
    ids.add(EVIDENCE_SOURCES.hydration)
    ids.add(EVIDENCE_SOURCES.nutrition)
    ids.add(EVIDENCE_SOURCES.reds)
  }
  if (/heat|hot|cramp|dizz|confus|faint/.test(text)) ids.add(EVIDENCE_SOURCES.heat)
  if (/concussion|headache|head injury/.test(text)) ids.add(EVIDENCE_SOURCES.concussion)
  if (/illness|sick|fever|respir|cough|breath/.test(text)) ids.add(EVIDENCE_SOURCES.illness)
  return [...ids]
}

function assessCheckIn(checkIn: any) {
  const questions: FollowUpQuestion[] = []
  const core = [
    ['energy', 'How is your energy right now?'],
    ['fatigue', 'How fatigued do you feel right now?'],
    ['soreness', 'How sore do you feel right now?'],
    ['stress', 'How much stress are you carrying right now?'],
  ]
  for (const [field, prompt] of core) {
    if (!isScaleAnswer(checkIn?.[field], 0, 5)) {
      questions.push(question(field, prompt, 'This current-state signal can change the event plan.'))
    }
  }
  if (typeof checkIn?.painConcern !== 'boolean') {
    questions.push(question('painConcern', 'Any pain or injury concern today?', 'A clear yes or no prevents missing active symptoms.'))
  }
  if (typeof checkIn?.symptomConcern !== 'boolean') {
    questions.push(question('symptomConcern', 'Feeling sick or noticing anything unusual?', 'A clear yes or no prevents illness symptoms from being silently treated as absent.'))
  }

  const painfulAreas = Object.entries(checkIn?.painMap ?? {}).filter(([, severity]) => Number(severity) > 0)
  if (checkIn?.painConcern === true && painfulAreas.length === 0) {
    questions.push(question('painMap', 'Where do you feel the concern?', 'Location connects symptoms to the movements demanded by this event.'))
  }
  for (const [area] of painfulAreas) {
    const details = checkIn?.painDetails?.[area] ?? {}
    const detailFields = [
      ['painType', 'What does the symptom feel like?', 'Symptom type helps identify patterns that should not be handled as routine soreness.'],
      ['hurtsWhen', 'When do you notice it?', 'The trigger connects the concern to event-specific movement.'],
      ['painTrend', 'Is it new, improving, unchanged, or worsening?', 'Trend is more useful than a single severity number.'],
      ['movementEffect', 'How much does it change your movement?', 'Function change is a safety-critical signal.'],
    ]
    for (const [field, prompt, reason] of detailFields) {
      if (!String(details?.[field] ?? '').trim()) questions.push(question(`painDetails.${area}.${field}`, prompt, reason))
    }
  }
  if (checkIn?.symptomConcern === true && !isScaleAnswer(checkIn?.illnessSymptoms, 1, 5)) {
    questions.push(question('illnessSymptoms', 'How much are the symptoms affecting you right now?', 'Current symptom impact determines whether normal training guidance is appropriate.'))
  }
  return questions
}

function assessCheckout(checkout: any) {
  const questions: FollowUpQuestion[] = []
  if (!String(checkout?.participation ?? '').trim()) questions.push(question('participation', 'How much of the event did you complete?', 'Participation gives the recovery score its event context.'))
  if (checkout?.participation !== 'Did not participate' && !isScaleAnswer(checkout?.actualMinutes, 0, 1_440)) questions.push(question('actualMinutes', 'How many minutes did you participate?', 'Duration is required to interpret the session load.'))
  if (checkout?.participation !== 'Did not participate' && !isScaleAnswer(checkout?.difficulty, 0, 10)) questions.push(question('difficulty', 'How hard did the event feel?', 'Session effort is required to interpret the workload response.'))
  for (const [field, prompt] of [['postFatigue', 'How fatigued are you now?'], ['postSoreness', 'How sore are you now?']]) {
    if (!isScaleAnswer(checkout?.[field], 0, 5)) questions.push(question(field, prompt, 'The immediate response shapes the recovery plan.'))
  }
  if (typeof checkout?.painConcern !== 'boolean') questions.push(question('painConcern', 'Any new or changed pain?', 'A clear yes or no prevents pain from being silently treated as absent.'))
  if (typeof checkout?.symptomConcern !== 'boolean') questions.push(question('symptomConcern', 'Any unusual symptoms during or after the event?', 'A clear yes or no is required for post-event safety.'))
  const painfulAreas = Object.entries(checkout?.painMap ?? {}).filter(([, severity]) => Number(severity) > 0)
  if (checkout?.painConcern === true && painfulAreas.length === 0) questions.push(question('painMap', 'Where do you feel the concern?', 'Location connects the symptom to the event response.'))
  for (const [area] of painfulAreas) {
    const details = checkout?.painDetails?.[area] ?? {}
    for (const [field, prompt, reason] of [
      ['painType', 'What does the symptom feel like?', 'Symptom type helps separate routine soreness from a concerning pattern.'],
      ['hurtsWhen', 'When do you notice it?', 'The trigger connects the concern to function.'],
      ['painTrend', 'Is it new, improving, unchanged, or worsening?', 'Trend is more useful than a single severity number.'],
      ['movementEffect', 'How much does it change your movement?', 'Function change is a safety-critical signal.'],
    ]) {
      if (!String(details?.[field] ?? '').trim()) questions.push(question(`painDetails.${area}.${field}`, prompt, reason))
    }
  }
  if (!String(checkout?.performanceRating ?? '').trim()) questions.push(question('performanceRating', 'How did your performance compare with normal?', 'The athlete-reported response helps personalize recovery without inferring it from workload alone.'))
  if (checkout?.symptomConcern === true && !(checkout?.heatSymptoms?.length > 0)) questions.push(question('heatSymptoms', 'What unusual symptom did you notice?', 'The actual symptom determines whether the response needs escalation.'))
  return questions
}

function assessment(questions: FollowUpQuestion[], payload: any): RecommendationInputAssessment {
  const deduplicated = [...new Map(questions.map((item) => [item.field, item])).values()]
  return {
    complete: deduplicated.length === 0,
    evidenceSourceIds: getEvidenceSourceIds(payload),
    missingFields: deduplicated.map((item) => item.field),
    policyVersion: RECOMMENDATION_POLICY_VERSION,
    questions: deduplicated.slice(0, 6),
  }
}

function isDeterministicRecommendation(value: any) {
  return Boolean(value && typeof value === 'object'
    && Number.isFinite(Number(value.score))
    && String(value.status ?? '').trim()
    && String(value.label ?? '').trim())
}

function isScaleAnswer(value: any, min: number, max: number) {
  if (value === null || value === undefined || value === '') return false
  const number = Number(value)
  return Number.isFinite(number) && number >= min && number <= max
}

function question(field: string, prompt: string, reason: string): FollowUpQuestion {
  return { field, prompt, reason }
}

function stringArray(value: any) {
  if (!Array.isArray(value)) return []
  return value.map((item) => typeof item === 'string' ? item : item?.message ?? item?.label).filter(Boolean).map(String)
}
