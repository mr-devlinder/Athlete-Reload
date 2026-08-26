export const READINESS_DOMAIN_VERSION = 'readiness-domains-2.0.0'

const domainDefinitions = {
  sleep: { label: 'Sleep and rhythm', weight: 1, limitation: 'Sleep supports readiness but does not clear participation by itself.' },
  physiology: { label: 'Physiological signals', weight: .72, limitation: 'Wearable signals are nonspecific and are interpreted only against a reliable personal baseline.' },
  subjective: { label: 'How you feel', weight: 1, limitation: 'Self-report is meaningful context, not a diagnosis.' },
  musculoskeletal: { label: 'Muscle and movement', weight: 1, limitation: 'Expected soreness is different from localized pain or loss of function.' },
  load: { label: 'Recent training demand', weight: .9, limitation: 'Training load describes demand; it does not predict injury.' },
  resources: { label: 'Fuel and hydration support', weight: 0, limitation: 'Logging does not measure hydration status or prove energy availability.' },
  health: { label: 'Health and safety', weight: 1, limitation: 'Symptoms can override training guidance but are not diagnosed by the app.' },
}

const isKnown = (value) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
const clamp = (value, minimum = 0, maximum = 100) => Math.max(minimum, Math.min(maximum, Number(value) || 0))

export function calculateReadinessDomains(current = {}, options = {}) {
  const baseline = buildRobustBaseline(options.baselineSamples, options.baseline ?? current.baseline ?? {})
  const baselineSampleSize = Number(options.baselineSampleSize ?? current.baselineSampleSize ?? baseline.sampleSize ?? 0)
  const safetyOverride = Boolean(options.safetyOverride)
  const domains = [
    buildSleepDomain(current, baseline, baselineSampleSize),
    buildPhysiologyDomain(current, baseline, baselineSampleSize),
    buildSubjectiveDomain(current),
    buildMusculoskeletalDomain(current),
    buildLoadDomain(current, options.recentLoad),
    buildResourcesDomain(current),
    buildHealthDomain(current, safetyOverride),
  ]

  const scoredDomains = domains.filter((domain) => domain.available && domain.weight > 0)
  const constraints = scoredDomains.map((domain) => domain.penalty).sort((first, second) => second - first)
  const abnormalDomains = scoredDomains.filter((domain) => domain.state !== 'supportive')
  const crossDomainAdjustment = Math.min(12, Math.max(0, abnormalDomains.length - 1) * 4)
  // Independent domain constraints shape the result in priority order. Missing domains
  // never enter this calculation, and no universal weighted-average score is used.
  const constraintPenalty = (constraints[0] ?? 0) + (constraints[1] ?? 0) * .35 + (constraints[2] ?? 0) * .15 + crossDomainAdjustment
  const score = Math.round(clamp(100 - constraintPenalty))
  const status = safetyOverride ? 'stop_and_seek_help' : score < 45 ? 'limit' : score < 80 ? 'adjust' : 'ready'
  const readinessState = safetyOverride
    ? 'Safety review required'
    : score >= 85
      ? 'High readiness'
      : score >= 70
        ? 'Normal readiness'
        : score >= 50
          ? 'Compromised readiness'
          : 'Recovery priority'
  const availableSignals = domains.reduce((sum, domain) => sum + domain.availableSignals, 0)
  const expectedSignals = domains.reduce((sum, domain) => sum + domain.expectedSignals, 0)
  const inputCoverage = expectedSignals ? availableSignals / expectedSignals : 0
  const measurementQuality = mean(domains.filter((domain) => domain.available).map((domain) => domain.confidence))
  const baselineMaturity = clamp(baselineSampleSize / 28, 0, 1)
  const confidence = round(clamp(.58 * inputCoverage + .27 * measurementQuality + .15 * baselineMaturity, 0, 1), 2)
  const allowedTrainingModification = getAllowedTrainingModification({ domains, safetyOverride, score })
  const eventDemand = interpretEventDemand(options.event ?? current.event ?? {})

  return {
    actionHorizons: buildActionHorizons(current, domains, safetyOverride),
    confidence,
    allowedTrainingModification,
    concordance: {
      abnormalDomainCount: abnormalDomains.length,
      level: abnormalDomains.length >= 3 ? 'strong' : abnormalDomains.length === 2 ? 'moderate' : abnormalDomains.length === 1 ? 'isolated' : 'supportive',
      sourceDomains: abnormalDomains.map((domain) => domain.id),
    },
    dataQuality: {
      availableSignals,
      baselineSampleSize,
      expectedSignals,
      level: confidence >= .8 ? 'high' : confidence >= .55 ? 'moderate' : 'limited',
      missingDomains: domains.filter((domain) => !domain.available).map((domain) => domain.id),
    },
    domains,
    eventDemand,
    evidenceSourceIds: ['athlete-sleep-consensus-2021', 'subjective-monitoring-review-2015', 'athlete-hrv-review-2013', 'training-load-systematic-review-2016', 'nata-fluid-replacement-2017'],
    improvementOpportunity: score >= 85 ? 'Protect today’s strong position' : score >= 70 ? 'A few targeted actions may help' : score >= 50 ? 'Prioritize the largest limiting domains' : 'Recovery and safety come before optimization',
    metricIds: domains.flatMap((domain) => domain.metricIds),
    readinessState,
    safety: {
      override: safetyOverride,
      status: safetyOverride ? 'safety_review_required' : 'no_override',
    },
    score,
    status,
    version: READINESS_DOMAIN_VERSION,
  }
}

function buildSleepDomain(current, baseline, sampleSize) {
  const duration = isKnown(current.sleep) ? Number(current.sleep) : null
  const quality = isKnown(current.sleepQuality) ? Number(current.sleepQuality) : null
  const typicalDuration = getBaselineValue(baseline, 'sleep')
  let penalty = 0
  const signals = []
  if (duration !== null) {
    const shortfall = sampleSize >= 7 && isKnown(typicalDuration)
      ? Math.max(0, Number(typicalDuration) - duration)
      : Math.max(0, 8 - duration)
    penalty += clamp(shortfall * 8, 0, 24)
    signals.push(shortfall >= 1.5 ? 'Sleep was well below your normal amount.' : shortfall >= .5 ? 'Sleep was a little below your normal amount.' : 'Sleep duration was close to your normal amount.')
  }
  if (quality !== null) penalty += clamp((5 - quality) * 4, 0, 16)
  return createDomain('sleep', penalty, [duration, quality], 2, signals, ['sleep_duration', 'sleep_quality'], sampleSize >= 7 ? .88 : .68)
}

function buildPhysiologyDomain(current, baseline, sampleSize) {
  const candidates = [
    getPhysiologySignal('hrv_rmssd', current.hrvRmssd, getBaselineValue(baseline, 'hrvRmssd'), 'low', current.hrvQuality),
    getPhysiologySignal('resting_heart_rate', current.restingHeartRate, getBaselineValue(baseline, 'restingHeartRate'), 'high', current.restingHeartRateQuality),
    getPhysiologySignal('respiratory_rate', current.respiratoryRate, getBaselineValue(baseline, 'respiratoryRate'), 'high', current.respiratoryRateQuality),
    getPhysiologySignal('temperature_deviation', current.temperatureDeviation, 0, 'high', current.temperatureQuality, true),
  ].filter(Boolean)
  const abnormal = candidates.filter((signal) => signal.abnormal)
  const penalty = abnormal.length >= 3 ? 24 : abnormal.length === 2 ? 14 : abnormal.length === 1 ? 4 : 0
  const messages = abnormal.length >= 2
    ? [`${abnormal.length} independent physiological signals moved away from your normal range.`]
    : abnormal.length === 1
      ? ['One physiological signal moved away from normal; it is being treated as context, not a decision by itself.']
      : candidates.length ? ['Available physiological signals were near their usable baseline.'] : []
  const averageQuality = mean(candidates.map((signal) => signal.quality))
  return createDomain('physiology', penalty, candidates, 4, messages, candidates.map((signal) => signal.id), sampleSize >= 14 ? averageQuality : averageQuality * .65)
}

function buildSubjectiveDomain(current) {
  const energy = isKnown(current.energy) ? Number(current.energy) : null
  const fatigue = isKnown(current.fatigue) ? Number(current.fatigue) : null
  const stress = isKnown(current.stress) ? Number(current.stress) : null
  const perceivedRecovery = isKnown(current.perceivedRecovery) ? Number(current.perceivedRecovery) : null
  const penalty = clamp(
    (energy === null ? 0 : Math.max(0, 5 - energy) * 6)
      + (fatigue === null ? 0 : Math.max(0, fatigue - 1) * 6)
      + (stress === null ? 0 : Math.max(0, stress - 2) * 3)
      + (perceivedRecovery === null ? 0 : Math.max(0, 5 - perceivedRecovery) * 4),
    0,
    42,
  )
  const messages = []
  if (fatigue >= 4) messages.push('You reported higher-than-usual fatigue.')
  if (energy !== null && energy <= 2) messages.push('Your current energy is low.')
  if (stress >= 4) messages.push('Mental stress is adding to today’s load.')
  if (!messages.length && [energy, fatigue, stress].some((value) => value !== null)) messages.push('Your current self-report does not show a major subjective limitation.')
  return createDomain('subjective', penalty, [energy, fatigue, stress, perceivedRecovery], 4, messages, ['energy', 'fatigue', 'stress', 'perceived_recovery'], .92)
}

function buildMusculoskeletalDomain(current) {
  const soreness = isKnown(current.soreness) ? Number(current.soreness) : null
  const pain = Math.max(0, Number(current.pain) || 0, ...Object.values(current.painMap ?? {}).map((value) => Number(value) || 0))
  const functional = Boolean(current.painAffectsMovement || current.movementChanged || current.functionalLimitation)
  const penalty = clamp((soreness === null ? 0 : Math.max(0, soreness - 1) * 5) + pain * 5 + (functional ? 18 : 0), 0, 48)
  const messages = []
  if (functional) messages.push('Pain or symptoms are affecting normal movement or performance.')
  else if (pain > 0) messages.push('Localized pain is being kept separate from normal muscle soreness.')
  else if (soreness >= 4) messages.push('General soreness is elevated; reassess it during the warm-up.')
  else if (soreness !== null) messages.push('No meaningful movement limitation was reported.')
  return createDomain('musculoskeletal', penalty, [soreness, isKnown(current.pain) ? current.pain : null, functional ? 1 : null], 3, messages, ['general_soreness', 'localized_pain', 'functional_limitation'], .94)
}

function buildLoadDomain(current, recentLoad = {}) {
  const yesterday = current.yesterdayLoad
  const sessionLoad = isKnown(recentLoad.sessionRpeLoad ?? current.sessionRpeLoad) ? Number(recentLoad.sessionRpeLoad ?? current.sessionRpeLoad) : null
  const sameDayEvents = Number(recentLoad.sameDayEventCount ?? current.sameDayEventCount ?? 0)
  const categoryPenalty = { Rest: 0, Light: 4, Moderate: 9, Hard: 16, Game: 20 }[yesterday] ?? 0
  const penalty = clamp(categoryPenalty + Math.max(0, sameDayEvents - 1) * 5 + clamp(Number(recentLoad.loadPenalty) || 0, 0, 18), 0, 38)
  const messages = []
  if (['Hard', 'Game'].includes(yesterday)) messages.push(`Yesterday’s ${String(yesterday).toLowerCase()} demand increases the recovery work today.`)
  if (sameDayEvents > 1) messages.push(`${sameDayEvents} events are adding density to today’s schedule.`)
  if (!messages.length && (yesterday || sessionLoad !== null)) messages.push('Recent training demand is not unusually high in the available record.')
  return createDomain('load', penalty, [yesterday ? 1 : null, sessionLoad, sameDayEvents || null], 3, messages, ['session_rpe_load', 'recent_load', 'schedule_density'], .82)
}

function buildResourcesDomain(current) {
  const hydration = current.hydration
  const fuel = current.fuelStatus ?? current.nutritionStatus
  const available = Boolean(hydration || fuel || current.hydrationLogged || current.nutritionLogged)
  const messages = []
  if (hydration === 'Poor') messages.push('Fluid intake was reported as below your normal plan; this informs actions, not the readiness score.')
  if (fuel === 'behind' || fuel === 'Poor') messages.push('Fueling may be behind the planned demand; this informs recovery actions rather than proving a deficit.')
  if (!messages.length && available) messages.push('Logged fueling and hydration are available as planning context.')
  return createDomain('resources', 0, available ? [1] : [], 2, messages, ['fueling_context', 'hydration_context'], .7)
}

function buildHealthDomain(current, safetyOverride) {
  const illness = isKnown(current.illnessSymptoms) ? Number(current.illnessSymptoms) : current.illness === true ? 3 : null
  const symptoms = Array.isArray(current.heatSymptoms) ? current.heatSymptoms : []
  const penalty = safetyOverride ? 60 : clamp((illness === null ? 0 : illness * 8) + symptoms.length * 5, 0, 36)
  const messages = safetyOverride
    ? ['A safety finding takes priority over readiness optimization.']
    : illness !== null && illness > 0
      ? ['Current illness symptoms reduce confidence in normal training guidance.']
      : illness !== null ? ['No unusual illness symptoms were reported.'] : []
  return createDomain('health', penalty, [illness, symptoms.length || null], 2, messages, ['illness_symptoms', 'safety_findings'], .96)
}

function createDomain(id, penalty, rawSignals, expectedSignals, messages, metricIds, confidence) {
  const definition = domainDefinitions[id]
  const availableSignals = rawSignals.filter((value) => value !== null && value !== undefined && value !== '').length
  const available = availableSignals > 0
  const state = !available ? 'unknown' : penalty >= 28 ? 'substantially_compromised' : penalty >= 12 ? 'slightly_compromised' : 'supportive'
  return {
    available,
    availableSignals,
    calculationVersion: READINESS_DOMAIN_VERSION,
    confidence: round(clamp(confidence, 0, 1), 2),
    currentContribution: round(-penalty, 1),
    expectedSignals,
    id,
    label: definition.label,
    limitation: definition.limitation,
    messages,
    metricIds,
    penalty: round(penalty, 1),
    supportingSourceRecords: metricIds.filter((_, index) => rawSignals[index] !== null && rawSignals[index] !== undefined && rawSignals[index] !== ''),
    state,
    weight: definition.weight,
  }
}

function getAllowedTrainingModification({ domains, safetyOverride, score }) {
  if (safetyOverride) return 'safety_review'
  const byId = Object.fromEntries(domains.map((domain) => [domain.id, domain]))
  if (byId.musculoskeletal.penalty >= 28 || byId.health.penalty >= 28 || score < 50) return 'recovery_emphasis'
  if (byId.musculoskeletal.penalty >= 12 || byId.health.penalty >= 12 || score < 65) return 'modified_intensity'
  if (byId.load.penalty >= 12 || byId.sleep.penalty >= 18 || byId.subjective.penalty >= 18 || score < 80) return 'modified_volume'
  return 'normal_training'
}

function interpretEventDemand(event) {
  const load = String(event.load ?? event.expectedDemand ?? '').toLowerCase()
  const durationMinutes = isKnown(event.expectedDuration ?? event.plannedMinutes) ? Number(event.expectedDuration ?? event.plannedMinutes) : null
  const level = ['high', 'game', 'competition'].includes(load) || durationMinutes >= 120
    ? 'high'
    : ['medium', 'moderate'].includes(load) || durationMinutes >= 60
      ? 'moderate'
      : load || durationMinutes !== null ? 'low' : 'unknown'
  return {
    durationMinutes,
    level,
    limitation: 'Planned demand changes how current constraints are managed; it does not change a safety finding.',
  }
}

export function buildRobustBaseline(samples, fallback = {}) {
  if (!Array.isArray(samples) || samples.length === 0) return fallback
  const keys = ['sleep', 'hrvRmssd', 'restingHeartRate', 'respiratoryRate', 'temperatureDeviation']
  const values = Object.fromEntries(keys.flatMap((key) => {
    const series = samples.map((sample) => Number(sample?.[key])).filter(Number.isFinite)
    if (!series.length) return []
    const center = median(series)
    return [[key, { median: round(center, 2), medianAbsoluteDeviation: round(median(series.map((value) => Math.abs(value - center))), 2), sampleSize: series.length }]]
  }))
  return { ...fallback, sampleSize: samples.length, values: { ...(fallback.values ?? {}), ...values } }
}

function buildActionHorizons(current, domains, safetyOverride) {
  if (safetyOverride) return {
    before_event: ['Pause participation and tell a coach, athletic trainer, parent, or qualified healthcare professional what you reported.'],
    during_event: [],
  }
  const byId = Object.fromEntries(domains.map((domain) => [domain.id, domain]))
  const beforeEvent = []
  const duringEvent = []
  if (byId.musculoskeletal.penalty >= 12) beforeEvent.push('Use a progressive warm-up and reassess whether soreness or pain changes normal movement before adding speed or load.')
  else beforeEvent.push('Use your normal progressive warm-up and build intensity in stages.')
  if (current.hydration === 'Poor') beforeEvent.push('Use normal, familiar fluids in small amounts; do not try to catch up by overdrinking.')
  if (['behind', 'Poor'].includes(current.fuelStatus ?? current.nutritionStatus)) beforeEvent.push('If time and tolerance allow, choose a familiar carbohydrate-rich snack rather than a new or heavy option.')
  if (byId.load.penalty >= 12) beforeEvent.push('Keep optional volume lower and protect the quality of the work that matters most today.')
  if (byId.load.penalty >= 12) duringEvent.push('Protect the highest-priority work and trim optional volume if effort or movement quality changes sooner than expected.')
  if (byId.musculoskeletal.penalty >= 12) duringEvent.push('Modify or stop if pain sharpens, symptoms worsen, or normal movement changes.')
  return {
    before_event: beforeEvent.slice(0, 3),
    during_event: duringEvent.slice(0, 2),
  }
}

function getPhysiologySignal(id, value, baseline, direction, quality = 'unknown', absoluteBaseline = false) {
  if (!isKnown(value) || !isKnown(baseline)) return null
  const qualityScore = quality === 'high' ? 1 : quality === 'low' ? .35 : .65
  if (qualityScore < .5) return { abnormal: false, id, quality: qualityScore, ignored: true }
  const current = Number(value)
  const normal = Number(baseline)
  const relativeDifference = absoluteBaseline ? Math.abs(current - normal) : Math.abs(current - normal) / Math.max(Math.abs(normal), 1)
  const movedInConcernDirection = direction === 'low' ? current < normal : current > normal
  return { abnormal: movedInConcernDirection && relativeDifference >= .08, id, quality: qualityScore }
}

function getBaselineValue(baseline, key) {
  const value = baseline?.values?.[key] ?? baseline?.[key]
  if (value && typeof value === 'object') return value.median ?? value.value ?? value.mean
  return value
}

function mean(values) {
  const known = values.filter((value) => Number.isFinite(Number(value)))
  return known.length ? known.reduce((sum, value) => sum + Number(value), 0) / known.length : 0
}

function median(values) {
  if (!values.length) return 0
  const ordered = values.slice().sort((first, second) => first - second)
  const middle = Math.floor(ordered.length / 2)
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2
}

function round(value, digits = 1) {
  const scale = 10 ** digits
  return Math.round(Number(value) * scale) / scale
}
