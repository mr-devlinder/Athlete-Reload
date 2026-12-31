import { describe, expect, it } from 'vitest'
import { getRecommendation } from './readiness'

const base = { energy: 4, fatigue: 1, soreness: 1, stress: 1, sleep: 8, sleepQuality: 4, illnessSymptoms: 0, pain: 0, painMap: {}, location: null, painType: null, hurtsWhen: null, injuryType: null, yesterdayLoad: 'Rest' }

describe('readiness while pain details are still blank', () => {
  it.each(['Game day', 'Gym session', 'Conditioning'])('does not crash for %s', (session) => {
    for (const pain of [1, 4, 6, 10]) {
      expect(getRecommendation({ ...base, session, pain }).message.todo).toMatch(/tell/i)
    }
  })

  it('does not crash or mention pain when only strong illness is reported', () => {
    expect(getRecommendation({ ...base, session: 'Game day', illnessSymptoms: 5 }).message.todo).not.toMatch(/pain/)
  })
})
