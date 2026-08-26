import { describe, expect, it } from 'vitest'
import {
  applyDeterministicRecommendationGuard,
  assessRecommendationRequest,
  RECOMMENDATION_EVIDENCE_VERSION,
} from './recommendationPolicy'

const deterministic = {
  action: 'Use a controlled warm-up.',
  breakdown: [{ label: 'Fatigue', value: -10 }],
  contextFactors: ['high fatigue'],
  engineVersion: 'deterministic-4.0.0',
  intensity: 'Controlled',
  label: 'Controlled Participation',
  reasons: [{ id: 'fatigue', label: 'High fatigue', source: 'current_state' }],
  schemaVersion: 3,
  score: 68,
  status: 'adjust',
  tone: 'caution',
}

describe('recommendation Edge policy', () => {
  it('rejects a detailed check-in when current-state answers are missing', () => {
    const result = assessRecommendationRequest({ requestType: 'check_in', checkIn: {}, deterministicRecommendation: deterministic })
    expect(result.complete).toBe(false)
    expect(result.missingFields).toEqual(expect.arrayContaining(['energy', 'painConcern', 'symptomConcern']))
    expect(result.questions.length).toBeLessThanOrEqual(6)
  })

  it('requires functional pain details only when pain is present', () => {
    const result = assessRecommendationRequest({
      requestType: 'check_in',
      deterministicRecommendation: deterministic,
      checkIn: {
        energy: 3, fatigue: 3, soreness: 2, stress: 1,
        painConcern: true, symptomConcern: false, illnessSymptoms: 0,
        painMap: { 'left-knee': 4 }, painDetails: {},
      },
    })
    expect(result.missingFields).toContain('painDetails.left-knee.movementEffect')
  })

  it('keeps the deterministic decision when the model proposes a conflicting result', () => {
    const guarded = applyDeterministicRecommendationGuard({
      action: 'Use a knee-specific warm-up.',
      label: 'Full Participation',
      score: 99,
      status: 'ready',
      tone: 'ready',
    }, deterministic)
    expect(guarded.score).toBe(68)
    expect(guarded.status).toBe('adjust')
    expect(guarded.label).toBe('Controlled Participation')
    expect(guarded.action).toContain('knee-specific')
    expect(guarded.evidenceVersion).toBe(RECOMMENDATION_EVIDENCE_VERSION)
  })

  it('accepts a complete saved checkout when building a recovery plan', () => {
    const result = assessRecommendationRequest({
      requestType: 'recovery_plan',
      deterministicRecommendation: deterministic,
      checkout: {
        actualMinutes: 72,
        difficulty: 7,
        painConcern: false,
        participation: 'Full',
        performanceRating: 'Normal',
        postFatigue: 3,
        postSoreness: 2,
        symptomConcern: false,
      },
    })

    expect(result.complete).toBe(true)
    expect(result.missingFields).toEqual([])
  })
})
