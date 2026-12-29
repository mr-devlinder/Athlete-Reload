// Written guidance: fixed actions chosen from the readiness decision. No model is involved.
const RECOVERY_REQUESTS = new Set(['post_checkout', 'recovery_plan'])
const HORIZONS = ['before_event', 'during_event', 'right_after', 'later_today', 'next_few_days']

const actionRegistry = {
  safety_pause: {
    actionId: 'safety_pause', title: 'Pause and get a qualified review', whyNow: 'A safety finding takes priority over performance optimization.',
    steps: ['Do not start or resume the session.', 'Tell a coach, athletic trainer, parent, or qualified healthcare professional what you reported.'],
    timing: 'Now', intendedDirection: 'Protect safe decision-making', stopOrModifyWhen: 'Resume only under qualified return-to-sport guidance.', sourceDomain: 'health', evidenceId: 'amsterdam-concussion-consensus-2023', horizon: 'before_event',
  },
  monitor_symptoms: {
    actionId: 'monitor_symptoms', title: 'Keep symptoms visible', whyNow: 'Changes in symptoms or function matter more than the readiness number.',
    steps: ['Note any worsening, new unusual symptom, or change in normal movement.', 'Seek urgent help for severe, rapidly worsening, heat-illness, breathing, chest, neurological, or consciousness symptoms.'],
    timing: 'Now and until reviewed', intendedDirection: 'Support timely escalation', stopOrModifyWhen: 'Do not self-test symptoms with harder exercise.', sourceDomain: 'health', evidenceId: 'nata-exertional-heat-illness-2015', horizon: 'before_event',
  },
  post_event_safety: {
    actionId: 'post_event_safety', title: 'Stop recovery experiments and get qualified help', whyNow: 'A concerning response after the completed session takes priority over routine recovery advice.',
    steps: ['Stop exercise and do not try to test the symptom.', 'Tell a coach, athletic trainer, parent, or qualified healthcare professional what happened.'],
    timing: 'Right after', intendedDirection: 'Support prompt, appropriate assessment', stopOrModifyWhen: 'Use emergency services for severe, rapidly worsening, breathing, chest, neurological, consciousness, or heat-illness symptoms.', sourceDomain: 'health', evidenceId: 'ioc-acute-respiratory-illness-2022', horizon: 'right_after',
  },
  post_event_monitor: {
    actionId: 'post_event_monitor', title: 'Keep the session response visible', whyNow: 'Pain, symptoms, and function can change after activity ends.',
    steps: ['Note any worsening symptom or change in normal movement.', 'Do not resume activity while the concern is unresolved.'],
    timing: 'Later today', intendedDirection: 'Support timely escalation if the response changes', stopOrModifyWhen: 'Seek urgent help for severe or rapidly worsening symptoms.', sourceDomain: 'health', evidenceId: 'ioc-acute-respiratory-illness-2022', horizon: 'later_today',
  },
  progressive_warmup: {
    actionId: 'progressive_warmup', title: 'Use the warm-up as a decision point', whyNow: 'Current soreness, pain, or fatigue should be checked against normal movement before demand rises.',
    steps: ['Start with familiar low-intensity movement.', 'Add speed and sport-specific movement in stages.', 'Reduce or stop if pain sharpens, symptoms worsen, or movement changes.'],
    timing: 'Before the event', durationMinutes: 10, intendedDirection: 'Improve movement confidence before loading', stopOrModifyWhen: 'Stop for worsening localized pain, unusual symptoms, or altered movement.', sourceDomain: 'musculoskeletal', evidenceId: 'training-load-systematic-review-2016', horizon: 'before_event',
  },
  protect_volume: {
    actionId: 'protect_volume', title: 'Protect quality by trimming optional volume', whyNow: 'Recent demand or current fatigue is above the athlete’s supportive range.',
    steps: ['Keep the highest-priority work.', 'Remove optional repetitions or conditioning.', 'Recheck effort and movement quality before adding more.'],
    timing: 'During this event', intendedDirection: 'Limit additional recovery demand', stopOrModifyWhen: 'Modify further if effort rises unexpectedly or technique changes.', sourceDomain: 'load', evidenceId: 'training-load-systematic-review-2016', horizon: 'during_event',
  },
  controlled_start: {
    actionId: 'controlled_start', title: 'Start the event under control', whyNow: 'The first minutes provide useful feedback about effort, movement quality, and symptoms under event-specific demand.',
    steps: ['Begin at a familiar, controlled pace or load.', 'Only build toward planned demand if effort, movement, and symptoms remain stable.'],
    timing: 'During this event', intendedDirection: 'Match participation to the current response', stopOrModifyWhen: 'Reduce or stop for worsening symptoms, altered movement, or unexpectedly high effort.', sourceDomain: 'subjective', evidenceId: 'subjective-monitoring-review-2015', horizon: 'during_event',
  },
  familiar_fuel: {
    actionId: 'familiar_fuel', title: 'Use familiar fuel that fits the time available', whyNow: 'Logged preparation suggests fueling support may be useful, without proving an energy deficit.',
    steps: ['Choose a familiar carbohydrate-rich food if time and tolerance allow.', 'Avoid a new, heavy, or difficult-to-digest option right before activity.'],
    timing: 'Before the event', durationMinutes: 10, intendedDirection: 'Support available energy for planned demand', stopOrModifyWhen: 'Skip or simplify if gastrointestinal symptoms appear.', sourceDomain: 'resources', evidenceId: 'acsm-nutrition-performance-2016', horizon: 'before_event',
  },
  familiar_fluids: {
    actionId: 'familiar_fluids', title: 'Use your normal fluid plan', whyNow: 'Fluid logs are planning context, not a hydration diagnosis.',
    steps: ['Drink familiar fluids in small, comfortable amounts.', 'Use thirst, conditions, and known sweat loss rather than forcing catch-up drinking.'],
    timing: 'Before and during the event', intendedDirection: 'Support individualized fluid replacement', stopOrModifyWhen: 'Do not keep drinking through nausea, bloating, confusion, or worsening symptoms.', sourceDomain: 'resources', evidenceId: 'nata-fluid-replacement-2017', horizon: 'before_event',
  },
  sleep_window: {
    actionId: 'sleep_window', title: 'Protect tonight’s sleep opportunity', whyNow: 'Sleep was below the athlete’s usable personal context or felt less restorative.',
    steps: ['Keep a realistic, consistent wind-down time.', 'Create enough time in bed to move back toward your usual need.'],
    timing: 'Later today', intendedDirection: 'Support recovery and next-day function', stopOrModifyWhen: 'Persistent sleep problems or excessive daytime sleepiness need qualified help.', sourceDomain: 'sleep', evidenceId: 'athlete-sleep-consensus-2021', horizon: 'later_today',
  },
  gradual_fluids: {
    actionId: 'gradual_fluids', title: 'Replace fluids gradually', whyNow: 'The completed session and conditions inform a fluid plan, but a fluid log does not establish hydration status.',
    steps: ['Drink according to thirst, conditions, and any measured change in body mass.', 'Use familiar fluids and account for what you already drank during the session.'],
    timing: 'Right after', intendedDirection: 'Support fluid balance without overdrinking', stopOrModifyWhen: 'Stop forced drinking; urgent symptoms such as confusion, collapse, or worsening nausea need prompt qualified help.', sourceDomain: 'resources', evidenceId: 'nata-fluid-replacement-2017', horizon: 'right_after',
  },
  recovery_meal: {
    actionId: 'recovery_meal', title: 'Return to familiar food', whyNow: 'A familiar meal or snack can support refueling and repair after the completed workload without implying an energy deficit.',
    steps: ['Choose carbohydrate-rich food plus a familiar protein source when appetite and tolerance allow.', 'Prioritize a normal meal sooner when another demanding session is scheduled within about a day.'],
    timing: 'Right after or at your next meal', intendedDirection: 'Support refueling and tissue repair', stopOrModifyWhen: 'Persistent inability to eat or drink, repeated vomiting, or suspected under-fueling needs qualified support.', sourceDomain: 'resources', evidenceId: 'acsm-nutrition-performance-2016', horizon: 'right_after',
  },
  reassess_response: {
    actionId: 'reassess_response', title: 'Reassess before the next hard session', whyNow: 'The trend in soreness, fatigue, pain, and function is more useful than a single post-event snapshot.',
    steps: ['Compare soreness, fatigue, pain, and normal movement with your usual response.', 'Complete a fresh check-in before the next event instead of carrying this result forward.'],
    timing: 'Over the next few days', intendedDirection: 'Use the actual recovery trend for the next decision', stopOrModifyWhen: 'New, worsening, or function-limiting symptoms need qualified review.', sourceDomain: 'subjective', evidenceId: 'subjective-monitoring-review-2015', horizon: 'next_few_days',
  },
}

export function selectGuidanceActions(decision = {}, { fuelStatus, hydrationStatus, requestType = 'check_in' } = {}) {
  const isRecovery = RECOVERY_REQUESTS.has(requestType)
  const safetyLocked = Boolean(decision.redFlag) || ['limit', 'stop_and_seek_help'].includes(decision.status)
  if (safetyLocked) return pick(isRecovery ? ['post_event_safety', 'post_event_monitor'] : ['safety_pause', 'monitor_symptoms'])
  if (isRecovery) return pick(['gradual_fluids', 'recovery_meal', 'sleep_window', 'reassess_response'])

  const loadPenalty = decision.domains?.find((domain) => domain.id === 'load')?.penalty ?? 0
  return pick([
    'progressive_warmup',
    'controlled_start',
    loadPenalty >= 12 && 'protect_volume',
    ['behind', 'Poor'].includes(fuelStatus) && 'familiar_fuel',
    ['behind', 'Poor'].includes(hydrationStatus) && 'familiar_fluids',
  ].filter(Boolean).slice(0, 4))
}

export function addWrittenGuidance(decision, context = {}) {
  if (!decision) return decision
  const coachingActions = selectGuidanceActions(decision, context)
  return {
    ...decision,
    coachingActions,
    actionHorizons: Object.fromEntries(HORIZONS.flatMap((horizon) => {
      const titles = coachingActions.filter((action) => action.horizon === horizon).map((action) => action.title)
      return titles.length ? [[horizon, titles]] : []
    })),
    evidenceSourceIds: [...new Set(coachingActions.map((action) => action.evidenceId))],
  }
}

function pick(ids) {
  return ids.map((id) => actionRegistry[id])
}
