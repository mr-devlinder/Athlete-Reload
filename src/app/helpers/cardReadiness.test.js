import { describe, expect, it } from 'vitest'
import { scoreReadiness } from '../../domain/readiness/readinessScore'
import { getReadinessContext } from './readiness'

const date = '2026-12-30'
const event = { id: 'practice', date, time: '18:00', type: 'Team practice', load: 'High' }
const match = { id: 'match', date, time: '10:00', type: 'Game' }
const food = { loggedAt: `${date}T12:10:00` }
const water = { amountMl: 500, loggedAt: `${date}T12:00:00` }
const nap = { kind: 'nap', minutes: 35, endedAt: `${date}T14:00:00` }

function score({ food, water, ...cards } = {}, wellness = {}) {
  return scoreReadiness({
    ...getReadinessContext({
      athleteProfile: { weightKg: 72 }, todayIso: date, event, schedule: [match, event],
      checkouts: [{ eventId: match.id, date, actualMinutes: 90, difficulty: 9 }],
      dailyWellness: { date, nutritionEntries: food ? [food] : [], mealTiming: { cards, waterEntries: water ? [water] : [] }, ...wellness },
    }),
    now: new Date(`${date}T15:00:00`),
  })
}

describe('Today intake logs and naps', () => {
  it('credits water, food and actual nap minutes without stacking repeated refueling', () => {
    const baseline = score({}).score
    expect(score({ water }).score).toBeGreaterThan(baseline)
    expect(score({ water, food }).score).toBeGreaterThan(score({ water }).score)
    expect(score({ water, food, nap }).score).toBeGreaterThan(score({ water, food }).score)
    expect(score({ food, water }, { nutritionEntries: [food, food] }).score).toBe(score({ food }).score)
  })

  it('does not infer a missed breakfast from the first logs after training', () => {
    const partial = score({ water, food: { ...food, calories: 400 } }, { hydrationMl: 500 })
    expect(partial.score).toBeGreaterThan(score({}).score)
    expect(partial.groups.find(({ id }) => id === 'fuel').points).toBe(0)
  })

  it('does not count old, pre-match, or undone logs as refueling', () => {
    const baseline = score({}).score
    expect(score({ food, nap }, { date: '2026-12-29' }).score).toBe(baseline)
    expect(score({ food: { ...food, loggedAt: `${date}T07:00:00` } }).recovered).toBe(0)
    expect(score({ water: { ...water, loggedAt: `${date}T07:00:00` } }).recovered).toBe(0)
    expect(score({ rest: { ...food, kind: 'rest' } }).score).toBe(baseline)
    expect(score(undefined).score).toBe(baseline)
  })
})
