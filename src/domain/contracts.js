// The shape every saved plan has. The words live in message: { why, todo }, plus a short why and what it's about.
export const RECOMMENDATION_SCHEMA_VERSION = 3
export const RECOMMENDATION_ENGINE_VERSION = 'deterministic-5.0.0'

export function getRecommendationStatus({ redFlag = false, score = 0 } = {}) {
  if (redFlag) return 'stop_and_seek_help'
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
  const { kinds = [], short, todo = '', why = '' } = recommendation.message ?? {}
  return {
    ...recommendation,
    schemaVersion: RECOMMENDATION_SCHEMA_VERSION,
    engineVersion: RECOMMENDATION_ENGINE_VERSION,
    status: recommendation.status ?? getRecommendationStatus(recommendation),
    confidence: recommendation.confidence ?? getRecommendationConfidence(context),
    message: { kinds, short: short ?? why, todo, why },
    summary: [why, todo].filter(Boolean).join(' '),
    reasons: (recommendation.reasons ?? []).map((reason, index) => (typeof reason === 'string' ? { id: `reason-${index + 1}`, label: reason } : reason)),
  }
}
