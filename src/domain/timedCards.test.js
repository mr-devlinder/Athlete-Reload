import { describe, expect, it } from 'vitest'
import { getTimedCards } from './timedCards'

const date = '2026-12-30'
const now = (time) => new Date(`${date}T${time}:00`)
const match = { id: 'match', date, time: '09:00', title: 'Morning match', type: 'Game', plannedMinutes: 110 }
const practice = { id: 'practice', date, time: '17:00', title: 'Evening practice', type: 'Training', plannedMinutes: 75 }
const matchCheckout = { eventId: match.id, date, participation: 'Stopped early', actualMinutes: 75, difficulty: 8, postFatigue: 4 }
const profile = { age: 24, weightKg: 70, sport: 'Soccer', dietaryPreferences: ['Vegan'] }

const day = (time, overrides = {}) => getTimedCards({ now: now(time), schedule: [practice, match], athleteProfile: profile, ...overrides })

describe('getTimedCards', () => {
  it('selects the 8-, 3-, and 1-hour preparation windows at their boundaries', () => {
    const options = { schedule: [practice] }
    expect(day('08:59', options).current.id).toBe(`${date}:practice:pre-8h`)
    expect(day('09:00', options).current.id).toBe(`${date}:practice:pre-8h`)
    expect(day('14:00', options).current.id).toBe(`${date}:practice:pre-3h`)
    expect(day('16:00', options).current).toMatchObject({ detail: expect.stringContaining('4:40 PM'), id: `${date}:practice:pre-1h` })
    expect(day('17:00', options).current.id).toBe(`${date}:practice:in-session`)
  })

  it('rebuilds a two-session timeline from breakfast to bedtime using actual minutes', () => {
    const breakfast = day('06:30')
    expect(breakfast.current.title).toBe('Eat before your game')
    expect(breakfast.later).toContainEqual(expect.objectContaining({ time: '4:00 PM', title: 'Get ready for practice' }))
    expect(day('10:20').current.id).toBe(`${date}:match:in-session`)
    const checkout = { checkouts: [matchCheckout] }
    expect(day('10:20', checkout).current).toMatchObject({
      id: `${date}:match:just-finished`, title: 'You stopped your game early after 75 minutes, and you’re wiped', detail: expect.stringContaining('18–28 g of protein'),
    })
    const between = day('12:30', checkout)
    expect(between.current).toMatchObject({ id: `${date}:practice:between` })
    expect(between.current.title).toContain('nap')
    expect(between.earlier).toContainEqual(expect.objectContaining({ detail: expect.stringContaining('75 minutes'), time: '10:15 AM', title: 'Game' }))
    expect(day('13:30', checkout).current.id).toBe(between.current.id)
    expect(day('14:00', checkout).current.title).toBe('Eat before practice')
    expect(day('16:00', checkout).current.detail).not.toContain('nap')
    expect(day('18:05', checkout).current.id).toBe(`${date}:practice:in-session`)
    const both = { checkouts: [matchCheckout, { eventId: practice.id, participation: 'Full', actualMinutes: 60 }] }
    expect(day('18:10', both).current.title).toBe('That was a full 60 minutes of practice')
    expect(day('20:00', both).current).toMatchObject({ id: `${date}:day:tonight` })
  })

  it('offers no nap on a tight turnaround and uses teen meal protein without an adult carbohydrate target', () => {
    const next = { ...practice, time: '11:45', load: 'High' }
    const result = day('10:20', { schedule: [match, next], checkouts: [matchCheckout], athleteProfile: { ...profile, age: 17, weightKg: 60 } })
    expect(result.current.detail).toContain('20–40 g of protein')
    expect(result.current.detail).not.toContain('per hour')
    expect(result.current.detail).not.toContain('nap')
  })

  it('uses an explicit end and offers rapid refueling only for a short hard adult turnaround', () => {
    const next = { ...practice, time: '13:00', load: 'High' }
    const checkouts = [{ ...matchCheckout, endedAt: now('10:00') }]
    const result = day('10:05', { schedule: [match, next], checkouts })
    expect(result.current.detail).toContain('77–84 g of carbs per hour')
    const unknownAge = day('10:05', { schedule: [match, next], checkouts, athleteProfile: { weightKg: 70 } })
    expect(unknownAge.current.detail).not.toMatch(/\d+ g (of carbs|protein)/)
  })

  it('honors allergies, ignores skipped sessions and leaves a rest day when nothing is scheduled', () => {
    const checkout = { ...matchCheckout, participation: 'Did not participate', actualMinutes: 0 }
    const result = day('12:00', { schedule: [match], checkouts: [checkout] })
    expect(result.current.id).toBe(`${date}:day:day-off-later`)
    expect(result.earlier.some(({ title }) => title.startsWith('Refuel'))).toBe(false)
    expect(day('09:30', { schedule: [] }).current.id).toBe(`${date}:day:day-off`)
    const safe = day('14:00', { schedule: [practice], athleteProfile: { foodAllergies: ['rice'], age: 24 } })
    expect(safe.current.detail).toContain('safe for your allergies')
    expect(safe.current.detail).not.toContain('rice')
  })

  it('does not let a safety finding become another exercise or nap prompt', () => {
    expect(day('06:30', { plan: { override: true } })).toMatchObject({ current: { title: 'Get help now' }, later: [] })
    expect(day('12:30', { checkouts: [{ ...matchCheckout, heatSymptoms: ['Chest pain'] }] })).toMatchObject({
      current: { title: 'Get help now' }, later: [],
    })
    expect(day('12:30', { plan: { headNote: 'Tell your trainer before you play.' } }).current.detail).toBe('Tell your trainer before you play.')
  })
})
