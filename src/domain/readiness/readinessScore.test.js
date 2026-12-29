import { describe, expect, it } from 'vitest'
import { exampleDays } from './exampleDays'
import { HEAD_MESSAGE, scoreReadiness } from './readinessScore'
import { limits } from './weights'

const byName = (name) => scoreReadiness(exampleDays.find((day) => day.name === name).input)

describe('readiness score', () => {
  it.each(exampleDays)('$name', ({ input, expect: words }) => {
    const result = scoreReadiness(input)
    expect(result.words).toBe(words)
    result.groups.forEach((group) => expect(group.points).toBeLessThanOrEqual(limits[group.id]))
  })

  it('never moves the score for a missing answer, only how sure it is', () => {
    const result = byName('Nothing answered')
    expect(result).toMatchObject({ score: 100, certainty: 'Less certain', ask: 'How long did you sleep?' })
  })

  it('depends on the event as well as the body', () => {
    expect(byName('Same knee, upper body lift').score).toBeGreaterThan(byName('Sore knee for 9 of 14 days, match').score)
    expect(byName('Same tired body, easy bike ride').score).toBeGreaterThan(byName('Hard match 7 hours ago, club practice next').score)
    expect(byName('Same, but ate properly and napped').score).toBeGreaterThan(byName('Hard match 7 hours ago, club practice next').score)
  })

  it('says why, and what would help', () => {
    const result = byName('Short sleep, bad food, headache, match in 5 hours')
    expect(result.headNote).toBe(HEAD_MESSAGE)
    expect(result.reasons).toHaveLength(3)
    expect(result.helps.length).toBeGreaterThan(0)
    expect(byName('Sore knee for 9 of 14 days, match').reasons[0]).toBe('Left knee: 10 of the last 14 days')
  })
})
