import { describe, expect, it } from 'vitest'
import { buildRobustBaseline, calculateReadinessDomains } from './readinessDomains'

describe('multimodal readiness domains', () => {
  it('does not penalize missing wearable or nutrition data', () => {
    const result = calculateReadinessDomains({ energy: 5, fatigue: 1, soreness: 1, sleep: 8, sleepQuality: 5, stress: 1, illnessSymptoms: 0, pain: 0 })
    expect(result.score).toBeGreaterThanOrEqual(95)
    expect(result.domains.find((domain) => domain.id === 'physiology').state).toBe('unknown')
    expect(result.domains.find((domain) => domain.id === 'resources').penalty).toBe(0)
    expect(result.confidence).toBeLessThan(1)
  })

  it('treats one wearable deviation as context and concordant signals more seriously', () => {
    const baseline = { sampleSize: 28, hrvRmssd: 70, restingHeartRate: 50, respiratoryRate: 14 }
    const one = calculateReadinessDomains({ hrvRmssd: 60, hrvQuality: 'high' }, { baseline, baselineSampleSize: 28 })
    const several = calculateReadinessDomains({ hrvRmssd: 56, hrvQuality: 'high', restingHeartRate: 58, restingHeartRateQuality: 'high', respiratoryRate: 16, respiratoryRateQuality: 'high' }, { baseline, baselineSampleSize: 28 })
    expect(one.domains.find((domain) => domain.id === 'physiology').penalty).toBe(4)
    expect(several.domains.find((domain) => domain.id === 'physiology').penalty).toBe(24)
    expect(several.score).toBeLessThan(one.score)
  })

  it('lets safety findings override an otherwise strong score', () => {
    const result = calculateReadinessDomains({ energy: 5, fatigue: 1, soreness: 1, sleep: 9, sleepQuality: 5 }, { safetyOverride: true })
    expect(result.status).toBe('stop_and_seek_help')
    expect(result.readinessState).toBe('Safety review required')
    expect(result.actionHorizons.before_event[0]).toMatch(/Pause participation/)
    expect(result.actionHorizons).toEqual(expect.objectContaining({ before_event: expect.any(Array), during_event: expect.any(Array) }))
    expect(result.actionHorizons).not.toHaveProperty('later_today')
    expect(result.actionHorizons).not.toHaveProperty('next_2_3_days')
  })

  it('uses a mature personal sleep baseline before a universal target', () => {
    const athleteNormal = calculateReadinessDomains({ sleep: 7.1, sleepQuality: 4 }, { baseline: { sampleSize: 28, values: { sleep: 7.2 } }, baselineSampleSize: 28 })
    const shortForAthlete = calculateReadinessDomains({ sleep: 7.1, sleepQuality: 4 }, { baseline: { sampleSize: 28, values: { sleep: 8.6 } }, baselineSampleSize: 28 })
    expect(shortForAthlete.domains.find((domain) => domain.id === 'sleep').penalty).toBeGreaterThan(athleteNormal.domains.find((domain) => domain.id === 'sleep').penalty)
  })

  it('keeps localized functional pain separate from generalized soreness', () => {
    const soreness = calculateReadinessDomains({ soreness: 4, pain: 0 })
    const functionalPain = calculateReadinessDomains({ soreness: 2, pain: 5, painAffectsMovement: true })
    expect(functionalPain.domains.find((domain) => domain.id === 'musculoskeletal').penalty).toBeGreaterThan(soreness.domains.find((domain) => domain.id === 'musculoskeletal').penalty)
    expect(functionalPain.allowedTrainingModification).toBe('recovery_emphasis')
  })

  it('reports cross-domain concordance without treating missing domains as abnormal', () => {
    const isolated = calculateReadinessDomains({ fatigue: 4 })
    const concordant = calculateReadinessDomains({ fatigue: 4, sleep: 5, sleepQuality: 2, soreness: 4 })
    expect(isolated.concordance.level).toBe('isolated')
    expect(concordant.concordance.abnormalDomainCount).toBeGreaterThanOrEqual(2)
    expect(concordant.score).toBeLessThan(isolated.score)
  })

  it('builds a median and MAD baseline that resists an outlier', () => {
    const baseline = buildRobustBaseline([{ sleep: 8 }, { sleep: 8.1 }, { sleep: 7.9 }, { sleep: 2 }])
    expect(baseline.values.sleep.median).toBeCloseTo(7.95)
    expect(baseline.values.sleep.medianAbsoluteDeviation).toBeLessThan(.2)
  })

  it('keeps planned demand contextual and cannot reverse a safety override', () => {
    const result = calculateReadinessDomains({ energy: 5, event: { load: 'high', plannedMinutes: 150 } }, { safetyOverride: true })
    expect(result.eventDemand.level).toBe('high')
    expect(result.allowedTrainingModification).toBe('safety_review')
  })
})
