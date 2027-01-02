import { describe, expect, it } from 'vitest'
import { getReadinessContext } from '../../app/helpers/readiness'
import { getRecommendation } from '../../utils/readiness'
import { getBodyFreshness, scoreReadiness } from './readinessScore'

const today = '2027-01-01'
const now = new Date(`${today}T13:00:00`)
const event = (id, date, time, type, minutes, extra = {}) => ({ id, date, time, type, title: type, load: 'Medium', plannedMinutes: minutes, ...extra })

const next = {
  game: event('game', today, '17:00', 'Game', 90, { load: 'High' }),
  practice: event('practice', today, '17:00', 'Practice', 120),
  lower: event('lower', today, '17:00', 'Lift', 60, { eventSubtype: 'Lower body' }),
  ride: event('ride', today, '17:00', 'Ride', 60, { eventSubtype: 'Easy', load: 'Low' }),
  upper: event('upper', today, '17:00', 'Lift', 60, { eventSubtype: 'Upper body' }),
}

const done = {
  game: event('was-game', '2026-12-31', '17:00', 'Game', 90, { load: 'High' }),
  practice: event('was-practice', '2026-12-31', '17:00', 'Practice', 120),
  lower: event('was-lower', '2026-12-31', '17:00', 'Lift', 60, { eventSubtype: 'Lower body' }),
  ride: event('was-ride', '2026-12-31', '17:00', 'Ride', 60),
  upper: event('was-upper', '2026-12-31', '17:00', 'Lift', 60, { eventSubtype: 'Upper body' }),
}

const checkout = (item, minutes = item.plannedMinutes, difficulty = 7) => ({ eventId: item.id, date: item.date, actualMinutes: minutes, difficulty, plannedType: item.type, title: item.type })
const answers = { ready: 4, energy: 4, sleep: 9, soreness: 2, illnessSymptoms: 0, painMap: {} }

function context(target, sessions, extra = {}) {
  const schedule = [...sessions.map(([item]) => item), target, ...[1, 2, 3].map((day) => event(`later-${day}`, `2027-01-0${day + 1}`, '17:00', 'Practice', 120))]
  return getReadinessContext({ athleteProfile: { sport: 'Soccer', weightKg: 70, heightCm: 178, dateOfBirth: '2007-05-02' }, checkouts: sessions.map(([item, ...rest]) => checkout(item, ...rest)), event: target, now, schedule, todayIso: today, ...extra })
}

describe('each kind of session against each kind of next event', () => {
  const lost = (was, target) => scoreReadiness({ ...context(next[target], [[done[was]]]), checkIn: answers }).groups.find((group) => group.id === 'training').points
  const grid = Object.fromEntries(Object.keys(done).map((was) => [was, Object.fromEntries(Object.keys(next).map((target) => [target, lost(was, target)]))]))

  it.each(['game', 'practice', 'lower', 'ride'])('a %s tires what uses legs far more than an upper body lift', (was) => {
    expect(grid[was].upper).toBeGreaterThan(0)
    ;['game', 'practice', 'lower', 'ride'].forEach((target) => expect(grid[was].upper).toBeLessThan(grid[was][target] * 0.75))
  })

  it('an upper body lift mostly tires the next upper body lift', () => {
    ;['game', 'practice', 'lower', 'ride'].forEach((target) => {
      expect(grid.upper[target]).toBeGreaterThan(0)
      expect(grid.upper[target]).toBeLessThan(grid.upper.upper * 0.75)
    })
  })

  it('a game matters more than practice, and an easy ride less', () => {
    Object.keys(done).filter((was) => was !== 'upper').forEach((was) => {
      expect(grid[was].game).toBeGreaterThan(grid[was].practice)
      expect(grid[was].ride).toBeLessThan(grid[was].practice)
    })
  })
})

// Three soccer days, then whatever comes next.
const realWeek = [
  [event('match', '2026-12-29', '18:00', 'Game', 90, { load: 'High' }), 90, 4],
  [event('team', '2026-12-30', '17:00', 'Practice', 180), 180, 7],
  [event('scrimmage', '2026-12-31', '16:00', 'Practice', 140, { eventSubtype: 'Scrimmage' }), 140, 7],
]
const ankle = { ...answers, painMap: { 'right-ankle': 1 } }
const breakfast = { date: today, nutritionEntries: [{ meal: 'Breakfast', calories: 300, loggedAt: new Date(`${today}T08:00:00`).toISOString() }] }
const real = (target) => ({ ...context(next[target], realWeek, { dailyWellness: breakfast }), checkIn: ankle })

describe('a real week: three soccer days, then', () => {
  const scores = Object.fromEntries(Object.keys(next).map((target) => [target, scoreReadiness(real(target)).score]))

  it.each([['upper', 77], ['ride', 71], ['lower', 68], ['practice', 68], ['game', 66]])('%s lands near %i', (target, aim) => {
    expect(Math.abs(scores[target] - aim), `${target} scored ${scores[target]}`).toBeLessThanOrEqual(4)
  })

  it('never warns about legs before an upper body lift', () => {
    const { message } = getRecommendation(real('upper').checkIn, real('upper'))
    expect(`${message.why} ${message.todo}`).not.toMatch(/legs|ankle|feet|sprint/i)
  })

  it('says how fresh each half of the body is', () => {
    expect(getBodyFreshness(real('upper'))).toMatchObject({ upper: { word: 'Fresh' }, legs: { word: 'Tired' } })
    expect(getBodyFreshness({})).toEqual({ upper: { causes: [], word: 'Fresh', value: 100 }, legs: { causes: [], word: 'Fresh', value: 100 } })
  })
})

it('counts sore legs against a game more than against an upper body lift', () => {
  const score = (target, soreArea) => scoreReadiness({ ...context(next[target], []), checkIn: { ...answers, soreness: 4, soreArea } }).score
  expect(score('upper', 'legs')).toBeGreaterThan(score('upper', 'upper'))
  expect(score('game', 'upper')).toBeGreaterThan(score('game', 'legs'))
})
