export const RECOMMENDATION_SCHEMA_VERSION = 3
export const RECOMMENDATION_ENGINE_VERSION = 'deterministic-4.0.0'
export const RECOMMENDATION_EVIDENCE_VERSION = 'athlete-guidance-2026-08-22'

export const recommendationStatuses = ['ready', 'adjust', 'limit', 'stop_and_seek_help']

export function getRecommendationStatus({ label, redFlag = false, score = 0 } = {}) {
  if (redFlag || label === 'Stop and Check In') return 'stop_and_seek_help'
  if (score < 45) return 'limit'
  if (score < 80) return 'adjust'
  return 'ready'
}

export function getRecommendationConfidence({ answeredInputs = 0, baselineSampleSize = 0, expectedInputs = 8 } = {}) {
  const inputCoverage = Math.max(0, Math.min(1, answeredInputs / expectedInputs))
  const baselineCoverage = Math.max(0, Math.min(1, baselineSampleSize / 14))
  return Math.round((0.72 * inputCoverage + 0.28 * baselineCoverage) * 100) / 100
}

export function createStructuredRecommendation(recommendation = {}, context = {}) {
  const status = recommendation.status ?? getRecommendationStatus(recommendation)
  const reasons = (recommendation.reasons ?? []).map((reason, index) => (
    typeof reason === 'string'
      ? { id: `reason-${index + 1}`, label: reason, source: 'current_state' }
      : reason
  ))
  const actions = (recommendation.actions ?? recommendation.focus ?? []).map((action, index) => (
    typeof action === 'string'
      ? { id: `action-${index + 1}`, instruction: action, timing: 'today' }
      : action
  ))
  const warnings = (recommendation.warnings ?? recommendation.avoid ?? []).map((warning, index) => (
    typeof warning === 'string'
      ? { id: `warning-${index + 1}`, message: warning }
      : warning
  ))

  return {
    ...recommendation,
    schemaVersion: RECOMMENDATION_SCHEMA_VERSION,
    engineVersion: RECOMMENDATION_ENGINE_VERSION,
    evidenceVersion: recommendation.evidenceVersion ?? RECOMMENDATION_EVIDENCE_VERSION,
    decisionAuthority: 'deterministic',
    status,
    confidence: recommendation.confidence ?? getRecommendationConfidence(context),
    primaryAction: recommendation.primaryAction ?? {
      instruction: recommendation.action ?? recommendation.summary ?? 'Use the plan that best matches how you feel today.',
      timing: 'now',
    },
    reasons,
    actions,
    warnings,
    adjustments: recommendation.adjustments ?? [],
  }
}
