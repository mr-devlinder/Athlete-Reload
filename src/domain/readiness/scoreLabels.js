import { READINESS_VERSION } from './weights'

// Scores saved before the current model stay in history, marked as old.
export const isOldScore = (entry) => entry?.recommendation?.readinessVersion !== READINESS_VERSION

export const shortScore = (entry) => (entry.recommendation?.override ? '!' : entry.score)

export function describeScore(entry) {
  if (entry.recommendation?.override) return 'Get help now'
  if (entry.correction) return `${entry.correction.to} of 100, was ${entry.correction.from}`
  return `${entry.score} of 100${isOldScore(entry) ? ' (old score)' : ''}`
}
