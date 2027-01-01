import { describe, expect, it } from 'vitest'
import { getRecommendation } from '../../utils/readiness'

const event = { date: '2026-10-14', id: 'practice', time: '18:00', type: 'Practice' }
const plan = (ready) => getRecommendation({ energy: 4, ready, sleep: 8, soreness: 0 }, { event, now: new Date('2026-10-14T10:00:00') })

describe('how ready they say they feel', () => {
  it('never argues with someone who says they’re ready', () => {
    expect(plan(4).score).toBe(plan(5).score)
    expect(plan(4).message.why).not.toMatch(/feel ready|kind of ready/)
  })

  it('counts more the less ready they feel, in their own words', () => {
    expect(plan(3).score).toBeLessThan(plan(4).score)
    expect(plan(1).score).toBeLessThan(plan(3).score)
    expect(plan(3).message.why).toContain('kind of ready')
    expect(plan(1).message.why).toContain('don’t feel ready')
  })
})
