import { describe, expect, it } from 'vitest'
import { changeWaterLog } from '../../domain/nutrition/waterLog'
import { guessEatenAt, stampIntake, wasLoggedLate } from '../../domain/nutrition/eatenAt'
import { getTimedCards } from '../../domain/timedCards'
import { describeEventChange, describeIntake } from '../../domain/voice/updates'
import { getRecommendation } from '../../utils/readiness'
import { getCorrectedHistory } from './corrections'
import { describeUpdate } from './dayUpdate'
import { getReadinessContext } from './readiness'

const today = '2026-10-14'
const at = (time) => new Date(`${today}T${time}:00`)
const profile = { dateOfBirth: '2005-05-02', goals: [], heightCm: 178, sport: 'Soccer', weightKg: 70 }
const practice = { id: 'practice', activityKey: 'Soccer', date: today, time: '07:00', type: 'Practice', load: 'Medium', expectedDuration: 90, plannedMinutes: 90 }
const game = { id: 'game', activityKey: 'Soccer', date: today, time: '19:00', type: 'Game', opponent: 'Northside', load: 'High', expectedDuration: 90, plannedMinutes: 90 }
const answers = { energy: 4, fatigue: 2, soreness: 2, stress: 1, sleep: 7, sleepQuality: 4, illnessSymptoms: 0, painMap: {} }
const lunch = { id: 'lunch', calories: 500, meal: 'Lunch', loggedAt: at('12:30').toISOString() }
const breakfast = { id: 'breakfast', calories: 900, meal: 'Breakfast', ...stampIntake(today, '08:30', at('17:00')) }
const data = (extra = {}) => ({ athleteProfile: profile, checkouts: [], dailyWellness: null, history: [], nutritionHistory: [], painIssues: [], painReports: [], recoveryCompletions: [], schedule: [practice, game], todayIso: today, ...extra })
const eaten = (...food) => { const day = { date: today, hydrationMl: 0, mealTiming: {}, nutritionEntries: food }; return { dailyWellness: day, nutritionHistory: [day] } }

// What saving a check-in stores.
function checkIn(event, time, state) {
  const now = at(time)
  const recommendation = getRecommendation(answers, getReadinessContext({ ...state, event, now }))
  return { ...answers, checkInType: 'pre_event', createdAt: now.toISOString(), date: event.date, eventId: event.id, eventTime: event.time, id: `in-${event.id}`, recommendation, score: recommendation.score, session: event.type }
}

describe('when food is added late', () => {
  it('asks with a sensible first guess, and remembers when it was really eaten', () => {
    expect(guessEatenAt('Breakfast', today, at('17:00'))).toBe('08:00')
    expect(guessEatenAt('Breakfast', today, at('07:10'))).toBe('07:10')
    expect(guessEatenAt('Dinner', '2026-10-13', at('09:00'))).toBe('18:30')
    expect(wasLoggedLate(breakfast)).toBe(true)
    expect(wasLoggedLate({ id: 'x', ...stampIntake(today, '16:55', at('17:00')) })).toBe(false)
    expect(stampIntake(today, '20:00', at('17:00')).loggedAt).toBe(at('17:00').toISOString())
  })

  it('moves tonight’s game and says why', () => {
    const before = data(eaten(lunch))
    const history = [checkIn(game, '16:30', before)]
    const after = { ...before, history, ...eaten(lunch, breakfast) }
    const text = describeUpdate({ after, before: { ...before, history }, cause: describeIntake(before.dailyWellness, after.dailyWellness), now: at('17:00') })
    expect(text).toMatch(/^You added breakfast from 8:30 AM\. Game vs Northside is \d+ now, was \d+\.$/)
  })

  it('explains why a first small log lowers the score', () => {
    const snack = { id: 'snack', calories: 200, meal: 'Snack', ...stampIntake(today, '16:55', at('17:00')) }
    const before = data({ history: [checkIn(game, '16:30', data())] })
    const text = describeUpdate({ after: { ...before, ...eaten(snack) }, before, cause: describeIntake(null, eaten(snack).dailyWellness), now: at('17:00') })
    expect(text).toMatch(/^You added a snack .* add anything you missed today\.$/)
  })

  it('corrects a game that is already over, and keeps the first score', () => {
    const before = data(eaten(lunch))
    const entry = checkIn(game, '16:30', before)
    const later = { ...breakfast, addedAt: at('22:00').toISOString() }
    const [fixed] = getCorrectedHistory({ ...before, history: [entry], ...eaten(lunch, later) })
    expect(fixed.correction).toMatchObject({ because: 'You added breakfast.', from: entry.score })
    expect(fixed.score).toBeGreaterThan(entry.score)
    expect(fixed.recommendation.score).toBe(fixed.score)
  })

  it('never counts food from before practice as eating after it', () => {
    const checkout = { id: 'out', eventId: 'practice', date: today, actualMinutes: 90, difficulty: 7, createdAt: at('08:40').toISOString() }
    const early = { id: 'early', calories: 600, meal: 'Breakfast', ...stampIntake(today, '06:15', at('16:00')) }
    const recovered = (food) => getRecommendation(answers, getReadinessContext({ ...data({ checkouts: [checkout], ...eaten(food) }), event: game, now: at('17:00') })).score
    expect(recovered(early)).toBeLessThan(recovered({ ...early, loggedAt: at('09:30').toISOString() }))
  })

  it('keeps when water was drunk', () => {
    const { mealTiming } = changeWaterLog({ hydrationMl: 0 }, 500, at('08:00').toISOString(), at('17:00').toISOString())
    expect(mealTiming.waterEntries[0]).toEqual({ addedAt: at('17:00').toISOString(), amountMl: 500, loggedAt: at('08:00').toISOString() })
  })
})

describe('a score only changes for a reason', () => {
  const before = data(eaten(lunch))
  const entry = checkIn(game, '16:30', before)

  it('stays the same when nothing late was added', () => {
    const dinner = { id: 'dinner', calories: 700, meal: 'Dinner', loggedAt: at('18:00').toISOString() }
    expect(getCorrectedHistory({ ...before, history: [entry], ...eaten(lunch, dinner) })[0]).toBe(entry)
    expect(getCorrectedHistory({ ...before, history: [{ ...entry, recommendation: { ...entry.recommendation, scoredAt: undefined } }], ...eaten(lunch, breakfast) })[0].score).toBe(entry.score)
  })

  it('goes down when an earlier session turns out harder, and starts from what was known', () => {
    const first = { id: 'out', eventId: 'practice', date: today, actualMinutes: 60, difficulty: 4, createdAt: at('08:40').toISOString(), recommendation: { savedAt: at('08:40').toISOString() } }
    const known = { ...before, checkouts: [first] }
    const saved = checkIn(game, '16:30', known)
    const edited = { ...first, actualMinutes: 90, difficulty: 9, recommendation: { original: { actualMinutes: 60, difficulty: 4 }, savedAt: at('21:00').toISOString() } }
    const [fixed] = getCorrectedHistory({ ...known, checkouts: [edited], history: [saved] })
    expect(fixed.score).toBeLessThan(saved.score)
    expect(getCorrectedHistory({ ...known, history: [saved] })[0]).toBe(saved)
  })
})

describe('when the schedule changes', () => {
  const canceled = { ...practice, canceledAt: at('06:00').toISOString(), cancelReason: 'called_off' }

  it('canceling lowers the food goal, says so, and undoing puts it back', () => {
    const before = data()
    const after = data({ schedule: [canceled, game] })
    const say = (from, to, was, is) => describeUpdate({ after: to, always: true, before: from, cause: describeEventChange(was, is), now: at('06:00') })
    expect(say(before, after, practice, canceled)).toMatch(/^Practice is canceled\. Today’s food goal is [\d,]+ kcal, was [\d,]+\.$/)
    expect(say(after, before, canceled, practice)).toMatch(/^Practice is back on\./)
  })

  it('takes canceled practice out of the day', () => {
    const titles = (schedule) => getTimedCards({ athleteProfile: profile, now: at('06:10'), schedule }).later.map((row) => row.title)
    expect(titles([practice, game])).toContain('Practice')
    expect(titles([canceled, game])).not.toContain('Practice')
  })

  it.each([['sick', 'You’re sick'], ['hurt', 'You’re hurt']])('being %s makes it a recovery day', (cancelReason, words) => {
    const off = { ...canceled, cancelReason }
    const alone = getTimedCards({ athleteProfile: profile, now: at('09:00'), schedule: [off] }).current
    expect(alone.detail).toContain(words)
    expect(getTimedCards({ athleteProfile: profile, now: at('09:00'), schedule: [off, game] }).current.detail).toContain('Your game vs Northside is still on at 7 PM')
  })

  it('says when something moved or changed', () => {
    const moved = { ...game, time: '20:30' }
    expect(describeEventChange(game, moved, at('20:30'), at('10:00'))).toBe('Your game vs Northside is at 8:30 PM now.')
    expect(describeEventChange(practice, { ...practice, type: 'Lift' }, at('07:00'), at('06:00'))).toBe('That’s your lift now.')
    expect(describeEventChange(game, { ...game, note: 'Bring white kit' }, at('19:00'), at('10:00'))).toBe('')
  })
})
