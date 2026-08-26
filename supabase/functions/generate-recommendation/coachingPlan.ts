import { EVIDENCE_SOURCES, RECOMMENDATION_EVIDENCE_VERSION, RECOMMENDATION_POLICY_VERSION } from './recommendationPolicy.ts'

export type ReadinessDomain = 'sleep' | 'subjective' | 'musculoskeletal' | 'load' | 'physiology' | 'resources' | 'health'

export type CoachingAction = {
  actionId: string
  title: string
  whyNow: string
  steps: [string, string, string?]
  timing: string
  durationMinutes?: number
  intendedDirection: string
  stopOrModifyWhen: string
  sourceDomain: ReadinessDomain
  evidenceId: string
  horizon: 'before_event' | 'during_event' | 'right_after' | 'later_today' | 'next_few_days'
}

export type CoachingPlan = {
  schemaVersion: 3
  explanation: string
  actions: CoachingAction[]
  actionHorizons: Partial<Record<CoachingAction['horizon'], string[]>>
  trendInsight?: string
  evidenceVersion: string
  policyVersion: string
  source: 'personalized' | 'deterministic_fallback'
}

const evidenceIds = new Set(Object.values(EVIDENCE_SOURCES))
const domains = new Set<ReadinessDomain>(['sleep', 'subjective', 'musculoskeletal', 'load', 'physiology', 'resources', 'health'])

const actionRegistry: Record<string, CoachingAction> = {
  safety_pause: {
    actionId: 'safety_pause', title: 'Pause and get a qualified review', whyNow: 'A safety finding takes priority over performance optimization.',
    steps: ['Do not start or resume the session.', 'Tell a coach, athletic trainer, parent, or qualified healthcare professional what you reported.'],
    timing: 'Now', intendedDirection: 'Protect safe decision-making', stopOrModifyWhen: 'Resume only under qualified return-to-sport guidance.', sourceDomain: 'health', evidenceId: EVIDENCE_SOURCES.concussion, horizon: 'before_event',
  },
  monitor_symptoms: {
    actionId: 'monitor_symptoms', title: 'Keep symptoms visible', whyNow: 'Changes in symptoms or function matter more than the readiness number.',
    steps: ['Note any worsening, new unusual symptom, or change in normal movement.', 'Seek urgent help for severe, rapidly worsening, heat-illness, breathing, chest, neurological, or consciousness symptoms.'],
    timing: 'Now and until reviewed', intendedDirection: 'Support timely escalation', stopOrModifyWhen: 'Do not self-test symptoms with harder exercise.', sourceDomain: 'health', evidenceId: EVIDENCE_SOURCES.heat, horizon: 'before_event',
  },
  post_event_safety: {
    actionId: 'post_event_safety', title: 'Stop recovery experiments and get qualified help', whyNow: 'A concerning response after the completed session takes priority over routine recovery advice.',
    steps: ['Stop exercise and do not try to test the symptom.', 'Tell a coach, athletic trainer, parent, or qualified healthcare professional what happened.'],
    timing: 'Right after', intendedDirection: 'Support prompt, appropriate assessment', stopOrModifyWhen: 'Use emergency services for severe, rapidly worsening, breathing, chest, neurological, consciousness, or heat-illness symptoms.', sourceDomain: 'health', evidenceId: EVIDENCE_SOURCES.illness, horizon: 'right_after',
  },
  post_event_monitor: {
    actionId: 'post_event_monitor', title: 'Keep the session response visible', whyNow: 'Pain, symptoms, and function can change after activity ends.',
    steps: ['Note any worsening symptom or change in normal movement.', 'Do not resume activity while the concern is unresolved.'],
    timing: 'Later today', intendedDirection: 'Support timely escalation if the response changes', stopOrModifyWhen: 'Seek urgent help for severe or rapidly worsening symptoms.', sourceDomain: 'health', evidenceId: EVIDENCE_SOURCES.illness, horizon: 'later_today',
  },
  progressive_warmup: {
    actionId: 'progressive_warmup', title: 'Use the warm-up as a decision point', whyNow: 'Current soreness, pain, or fatigue should be checked against normal movement before demand rises.',
    steps: ['Start with familiar low-intensity movement.', 'Add speed and sport-specific movement in stages.', 'Reduce or stop if pain sharpens, symptoms worsen, or movement changes.'],
    timing: 'Before the event', durationMinutes: 10, intendedDirection: 'Improve movement confidence before loading', stopOrModifyWhen: 'Stop for worsening localized pain, unusual symptoms, or altered movement.', sourceDomain: 'musculoskeletal', evidenceId: EVIDENCE_SOURCES.load, horizon: 'before_event',
  },
  protect_volume: {
    actionId: 'protect_volume', title: 'Protect quality by trimming optional volume', whyNow: 'Recent demand or current fatigue is above the athlete’s supportive range.',
    steps: ['Keep the highest-priority work.', 'Remove optional repetitions or conditioning.', 'Recheck effort and movement quality before adding more.'],
    timing: 'During this event', intendedDirection: 'Limit additional recovery demand', stopOrModifyWhen: 'Modify further if effort rises unexpectedly or technique changes.', sourceDomain: 'load', evidenceId: EVIDENCE_SOURCES.load, horizon: 'during_event',
  },
  controlled_start: {
    actionId: 'controlled_start', title: 'Start the event under control', whyNow: 'The first minutes provide useful feedback about effort, movement quality, and symptoms under event-specific demand.',
    steps: ['Begin at a familiar, controlled pace or load.', 'Only build toward planned demand if effort, movement, and symptoms remain stable.'],
    timing: 'During this event', intendedDirection: 'Match participation to the current response', stopOrModifyWhen: 'Reduce or stop for worsening symptoms, altered movement, or unexpectedly high effort.', sourceDomain: 'subjective', evidenceId: EVIDENCE_SOURCES.subjectiveMonitoring, horizon: 'during_event',
  },
  familiar_fuel: {
    actionId: 'familiar_fuel', title: 'Use familiar fuel that fits the time available', whyNow: 'Logged preparation suggests fueling support may be useful, without proving an energy deficit.',
    steps: ['Choose a familiar carbohydrate-rich food if time and tolerance allow.', 'Avoid a new, heavy, or difficult-to-digest option right before activity.'],
    timing: 'Before the event', durationMinutes: 10, intendedDirection: 'Support available energy for planned demand', stopOrModifyWhen: 'Skip or simplify if gastrointestinal symptoms appear.', sourceDomain: 'resources', evidenceId: EVIDENCE_SOURCES.nutrition, horizon: 'before_event',
  },
  familiar_fluids: {
    actionId: 'familiar_fluids', title: 'Use your normal fluid plan', whyNow: 'Fluid logs are planning context, not a hydration diagnosis.',
    steps: ['Drink familiar fluids in small, comfortable amounts.', 'Use thirst, conditions, and known sweat loss rather than forcing catch-up drinking.'],
    timing: 'Before and during the event', intendedDirection: 'Support individualized fluid replacement', stopOrModifyWhen: 'Do not keep drinking through nausea, bloating, confusion, or worsening symptoms.', sourceDomain: 'resources', evidenceId: EVIDENCE_SOURCES.hydration, horizon: 'before_event',
  },
  sleep_window: {
    actionId: 'sleep_window', title: 'Protect tonight’s sleep opportunity', whyNow: 'Sleep was below the athlete’s usable personal context or felt less restorative.',
    steps: ['Keep a realistic, consistent wind-down time.', 'Create enough time in bed to move back toward your usual need.'],
    timing: 'Later today', intendedDirection: 'Support recovery and next-day function', stopOrModifyWhen: 'Persistent sleep problems or excessive daytime sleepiness need qualified help.', sourceDomain: 'sleep', evidenceId: EVIDENCE_SOURCES.sleep, horizon: 'later_today',
  },
  gradual_fluids: {
    actionId: 'gradual_fluids', title: 'Replace fluids gradually', whyNow: 'The completed session and conditions inform a fluid plan, but a fluid log does not establish hydration status.',
    steps: ['Drink according to thirst, conditions, and any measured change in body mass.', 'Use familiar fluids and account for what you already drank during the session.'],
    timing: 'Right after', intendedDirection: 'Support fluid balance without overdrinking', stopOrModifyWhen: 'Stop forced drinking; urgent symptoms such as confusion, collapse, or worsening nausea need prompt qualified help.', sourceDomain: 'resources', evidenceId: EVIDENCE_SOURCES.hydration, horizon: 'right_after',
  },
  recovery_meal: {
    actionId: 'recovery_meal', title: 'Return to familiar food', whyNow: 'A familiar meal or snack can support refueling and repair after the completed workload without implying an energy deficit.',
    steps: ['Choose carbohydrate-rich food plus a familiar protein source when appetite and tolerance allow.', 'Prioritize a normal meal sooner when another demanding session is scheduled within about a day.'],
    timing: 'Right after or at your next meal', intendedDirection: 'Support refueling and tissue repair', stopOrModifyWhen: 'Persistent inability to eat or drink, repeated vomiting, or suspected under-fueling needs qualified support.', sourceDomain: 'resources', evidenceId: EVIDENCE_SOURCES.nutrition, horizon: 'right_after',
  },
  reassess_response: {
    actionId: 'reassess_response', title: 'Reassess before the next hard session', whyNow: 'The trend in soreness, fatigue, pain, and function is more useful than a single post-event snapshot.',
    steps: ['Compare soreness, fatigue, pain, and normal movement with your usual response.', 'Complete a fresh check-in before the next event instead of carrying this result forward.'],
    timing: 'Over the next few days', intendedDirection: 'Use the actual recovery trend for the next decision', stopOrModifyWhen: 'New, worsening, or function-limiting symptoms need qualified review.', sourceDomain: 'subjective', evidenceId: EVIDENCE_SOURCES.subjectiveMonitoring, horizon: 'next_few_days',
  },
  detailed_checkin: {
    actionId: 'detailed_checkin', title: 'Complete the detailed check-in', whyNow: 'An unstructured quick note does not contain enough verified information for a full readiness decision.',
    steps: ['Record current fatigue, soreness, stress, sleep, pain, and unusual symptoms.', 'Select the event so preparation can be tied to its actual demands.'],
    timing: 'Before the event', intendedDirection: 'Collect enough current information for a defensible decision', stopOrModifyWhen: 'Do not wait for the app if you have a severe or rapidly worsening symptom.', sourceDomain: 'subjective', evidenceId: EVIDENCE_SOURCES.subjectiveMonitoring, horizon: 'before_event',
  },
}

export function buildDeterministicPlan(payload: any): CoachingPlan {
  const decision = payload?.deterministicRecommendation ?? {}
  const safetyLocked = Boolean(decision.redFlag) || ['limit', 'stop_and_seek_help'].includes(String(decision.status ?? '')) || decision.allowedTrainingModification === 'safety_review'
  const isRecovery = ['post_checkout', 'recovery_plan'].includes(payload?.requestType)
  if (safetyLocked) return isRecovery
    ? makePlan(decision.summary || 'Your post-event response needs qualified review before routine recovery guidance.', ['post_event_safety', 'post_event_monitor'])
    : makePlan(decision.summary || 'Your reported safety information needs qualified review before performance guidance.', ['safety_pause', 'monitor_symptoms'])

  if (isRecovery) {
    return makePlan(decision.summary || 'Use the completed session and your current response to guide recovery.', ['gradual_fluids', 'recovery_meal', 'sleep_window', 'reassess_response'])
  }

  if (payload?.requestType === 'quick_checkin') return makePlan(decision.summary || 'A detailed check-in is needed before a full event recommendation.', ['detailed_checkin'])

  const domainMap = Object.fromEntries((decision.domains ?? []).map((domain: any) => [domain.id, domain]))
  const selected: string[] = []
  selected.push('progressive_warmup', 'controlled_start')
  if ((domainMap.load?.penalty ?? 0) >= 12 || ['modified_volume', 'modified_intensity'].includes(decision.allowedTrainingModification)) selected.push('protect_volume')
  if (['behind', 'Poor'].includes(payload?.checkIn?.fuelStatus ?? payload?.nutritionContext?.status)) selected.push('familiar_fuel')
  if ((payload?.checkIn?.hydration ?? payload?.nutritionContext?.hydrationStatus) === 'Poor') selected.push('familiar_fluids')
  return makePlan(decision.summary || 'Use today’s strongest constraints to guide the event, then record the actual response.', [...new Set(selected)].slice(0, 4))
}

export function validateAndGuardPlan(candidate: any, fallback: CoachingPlan, deterministic: any, requestType = 'check_in'): CoachingPlan {
  const safetyLocked = Boolean(deterministic?.redFlag) || ['limit', 'stop_and_seek_help'].includes(String(deterministic?.status ?? '')) || deterministic?.allowedTrainingModification === 'safety_review'
  if (safetyLocked) return fallback
  if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.actions) || candidate.actions.length < 1 || candidate.actions.length > 4) return fallback
  const allowedActionIds = new Set(fallback.actions.map((action) => action.actionId))
  const allowedHorizons = new Map(fallback.actions.map((action) => [action.actionId, action.horizon]))
  const requestHorizons = new Set(['post_checkout', 'recovery_plan'].includes(requestType)
    ? ['right_after', 'later_today', 'next_few_days']
    : ['before_event', 'during_event'])
  const actions = candidate.actions.map(normalizeAction).filter((action: CoachingAction | null): action is CoachingAction => Boolean(action))
  if (actions.length !== candidate.actions.length || actions.some((action) => !requestHorizons.has(action.horizon) || !allowedActionIds.has(action.actionId) || allowedHorizons.get(action.actionId) !== action.horizon)) return fallback
  return {
    schemaVersion: 3,
    explanation: cleanText(candidate.explanation, 320) || fallback.explanation,
    actions,
    actionHorizons: groupActionHorizons(actions),
    trendInsight: cleanText(candidate.trendInsight, 220) || undefined,
    evidenceVersion: RECOMMENDATION_EVIDENCE_VERSION,
    policyVersion: RECOMMENDATION_POLICY_VERSION,
    source: 'personalized',
  }
}

export function toLegacyRecommendation(plan: CoachingPlan, deterministic: any) {
  const actions = plan.actions
  const actionHorizons = Object.fromEntries(['before_event', 'during_event', 'right_after', 'later_today', 'next_few_days'].flatMap((horizon) => {
    const items = actions.filter((action) => action.horizon === horizon).map((action) => action.title)
    return items.length ? [[horizon, items]] : []
  }))
  return {
    ...deterministic,
    action: actions[0]?.title ?? deterministic?.action ?? '',
    avoid: actions.map((action) => action.stopOrModifyWhen).filter(Boolean),
    coachingActions: actions,
    actionHorizons,
    decisionAuthority: 'deterministic',
    evidenceSourceIds: [...new Set(actions.map((action) => action.evidenceId))],
    evidenceVersion: plan.evidenceVersion,
    focus: actions.map((action) => action.title),
    policyVersion: plan.policyVersion,
    preparation: actions.filter((action) => /before|now/i.test(action.timing)).flatMap((action) => action.steps),
    reassess: actions.map((action) => action.stopOrModifyWhen),
    recovery: actions.filter((action) => /after|later|tonight/i.test(action.timing)).flatMap((action) => action.steps),
    schemaVersion: Math.max(3, Number(deterministic?.schemaVersion) || 0),
    summary: plan.explanation,
  }
}

function makePlan(explanation: string, ids: string[]): CoachingPlan {
  const actions = ids.map((id) => actionRegistry[id])
  return { schemaVersion: 3, explanation, actions, actionHorizons: groupActionHorizons(actions), evidenceVersion: RECOMMENDATION_EVIDENCE_VERSION, policyVersion: RECOMMENDATION_POLICY_VERSION, source: 'deterministic_fallback' }
}

function groupActionHorizons(actions: CoachingAction[]) {
  return Object.fromEntries(['before_event', 'during_event', 'right_after', 'later_today', 'next_few_days'].flatMap((horizon) => {
    const items = actions.filter((action) => action.horizon === horizon).map((action) => action.title)
    return items.length ? [[horizon, items]] : []
  }))
}

function normalizeAction(value: any): CoachingAction | null {
  const sourceDomain = String(value?.sourceDomain ?? '') as ReadinessDomain
  const evidenceId = String(value?.evidenceId ?? '')
  const horizon = String(value?.horizon ?? '') as CoachingAction['horizon']
  const steps = Array.isArray(value?.steps) ? value.steps.map((step: any) => cleanText(step, 180)).filter(Boolean).slice(0, 3) : []
  if (!String(value?.actionId ?? '') || !domains.has(sourceDomain) || !evidenceIds.has(evidenceId) || !['before_event', 'during_event', 'right_after', 'later_today', 'next_few_days'].includes(horizon) || steps.length < 2) return null
  return {
    actionId: String(value.actionId), title: cleanText(value.title, 90), whyNow: cleanText(value.whyNow, 240), steps: steps as [string, string, string?],
    timing: cleanText(value.timing, 90), ...(Number.isFinite(Number(value.durationMinutes)) ? { durationMinutes: Math.max(1, Math.min(180, Math.round(Number(value.durationMinutes)))) } : {}),
    intendedDirection: cleanText(value.intendedDirection, 160), stopOrModifyWhen: cleanText(value.stopOrModifyWhen, 220), sourceDomain, evidenceId, horizon,
  }
}

function cleanText(value: any, maximum: number) { return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, maximum) }
