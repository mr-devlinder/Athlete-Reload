import { describe, expect, it } from 'vitest'
import { getNutritionTargets } from '../../lib/nutrition'
import { getFoodReason } from '../voice/food'
import { calculateDailyEnergyContext } from './dailyEnergy'

const today = '2026-10-14'
const yesterday = '2026-10-13'
const tomorrow = '2026-10-15'
const athlete = { age: 20, heightCm: 178, physiologySex: 'male', sport: 'Soccer', weightKg: 70 }
const event = (type, date = today, extra = {}) => ({ date, expectedDuration: 90, id: `${type}-${date}`, load: type === 'Game' ? 'High' : 'Medium', time: '18:00', type, ...extra })
const final = event('Game', today, { eventSubtype: 'Final' })
const light = event('Practice', today, { eventSubtype: 'Light', expectedDuration: 60, load: 'Low' })
const practice = event('Practice')
const done = (item, extra = {}) => ({ actualMinutes: 90, date: item.date, difficulty: 8, eventId: item.id, participation: 'Full', ...extra })
const goal = (schedule = [], checkouts = [], profile = athlete) => getNutritionTargets(profile, schedule, today, checkouts)
const reason = (schedule = [], checkouts = [], more = {}) => getFoodReason(goal(schedule, checkouts, more.profile).day, { goal: goal(schedule, checkouts, more.profile).calories, ...more })

describe('food goals that move with the day', () => {
  it('gives a day off, a light practice and a final clearly different goals', () => {
    const [off, easy, big] = [goal(), goal([light]), goal([final])]
    expect(easy.calories - off.calories).toBeGreaterThan(150)
    expect(big.calories - easy.calories).toBeGreaterThan(300)
    expect(big.carbohydrates - off.carbohydrates).toBeGreaterThan(100)
  })

  it('keeps carbs in the 6–8 g per kg range the day before, the day of and the day after a game', () => {
    for (const date of [yesterday, today, tomorrow]) {
      const { calories, carbohydrates, fats, protein } = goal([event('Game', date)])
      expect(carbohydrates).toBeGreaterThanOrEqual(420)
      expect(carbohydrates).toBeLessThanOrEqual(560)
      expect(calories).toBeGreaterThan(goal().calories)
      expect(Math.abs(carbohydrates * 4 + protein * 4 + fats * 9 - calories)).toBeLessThan(20)
    }
  })

  it('doesn’t load up for sports that don’t need it', () => {
    const golf = { ...athlete, sport: 'Golf' }
    expect(goal([event('Round', tomorrow)], [], golf).carbohydrates).toBe(goal([], [], golf).carbohydrates)
    expect(goal([event('Match', tomorrow, { expectedDuration: 10 })], [], { ...athlete, sport: 'Wrestling' }).calories).toBe(goal().calories)
  })

  it('uses what really happened after a checkout', () => {
    const planned = goal([practice]).calories
    expect(goal([practice], [done(practice, { actualMinutes: 30, difficulty: 3 })]).calories).toBeLessThan(planned)
    expect(goal([practice], [done(practice, { actualMinutes: 120, difficulty: 10 })]).calories).toBeGreaterThan(planned)
    expect(goal([practice], [done(practice, { actualMinutes: 0, difficulty: 0, participation: 'Did not participate' })]).calories).toBe(goal().calories)
  })

  it('doesn’t refuel for a game they barely played', () => {
    const game = event('Game', yesterday)
    expect(goal([game], [done(game, { actualMinutes: 10 })]).calories).toBe(goal().calories)
  })

  it('drops a canceled event', () => expect(goal([{ ...final, canceledAt: `${today}T10:00:00Z` }]).calories).toBe(goal().calories))
})

describe('goals', () => {
  const withGoal = (name, more = {}) => ({ ...athlete, goals: [{ name, priority: 'primary' }], ...more })

  it('adds protein and food for muscle', () => {
    expect(goal([], [], withGoal('Gain muscle')).calories).toBeGreaterThan(goal().calories)
    expect(goal([], [], withGoal('Gain muscle')).protein).toBeGreaterThan(goal().protein)
  })

  it('only trims days off for losing weight, never around training or a game', () => {
    const lean = withGoal('Lose weight')
    expect(goal([], [], lean).calories).toBeLessThan(goal().calories)
    for (const schedule of [[light], [final], [event('Game', tomorrow)], [event('Game', yesterday)]]) expect(goal(schedule, [], lean).calories).toBe(goal(schedule).calories)
  })

  it('never cuts food under 18', () => {
    for (const age of [15, 16, 17]) expect(goal([], [], withGoal('Lose weight', { age })).calories).toBe(goal([], [], { ...athlete, age }).calories)
  })

  it('follows the main goal, not whichever came first', () => {
    const goals = [{ name: 'Lose weight', priority: 'secondary' }, { name: 'Gain muscle', priority: 'primary' }]
    expect(goal([], [], { ...athlete, goals }).calories).toBeGreaterThan(goal().calories)
  })
})

it('uses only the optional physiology field', () => {
  expect(calculateDailyEnergyContext({ ...athlete, genderIdentity: 'male', physiologySex: '' }, [], today).physiologyAssumption).toBe('neutral_estimate')
  expect(calculateDailyEnergyContext({ ...athlete, genderIdentity: 'female' }, [], today).physiologyAssumption).toBe('male')
})

describe('the line that says why', () => {
  it('reads like someone who knows the day', () => {
    const tomorrowGame = event('Game', tomorrow, { opponent: 'Lakeview' })
    const played = event('Game', yesterday)
    expect({
      'a day off': reason(),
      'a light practice': reason([light]),
      'a final tonight': reason([final]),
      'after the final': reason([final], [done(final, { actualMinutes: 70, difficulty: 9 })]),
      'two sessions': reason([practice, { ...final, time: '21:00' }]),
      'the day before': reason([tomorrowGame]),
      'practice the day before': reason([practice, tomorrowGame]),
      'the day after': reason([played], [done(played)]),
      'sat out': reason([practice], [done(practice, { actualMinutes: 0, difficulty: 0, participation: 'Did not participate' })]),
      'canceled': reason([{ ...practice, canceledAt: 'x' }]),
      'canceled after eating': reason([{ ...practice, canceledAt: 'x' }], [], { eaten: 3000 }),
      'losing weight, day off': reason([], [], { profile: { ...athlete, goals: [{ name: 'Lose weight', priority: 'primary' }] } }),
    }).toMatchSnapshot()
  })
})
