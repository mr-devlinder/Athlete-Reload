import { describe, expect, it } from 'vitest'
import { getCheckInMissing, getCheckoutMissing, fromCheckout, getSleepAlreadyLogged, nearestOption, toCheckout } from './questions'

const checkIn = { energy: 4, illnessSymptoms: 0, painConcern: false, ready: 4, soreness: 0 }
const checkout = { amount: 'all', difficulty: 7, painConcern: false, postFatigue: 3, postSoreness: 2, symptoms: [] }
const game = { expectedDuration: 90, type: 'Game' }
const practice = { expectedDuration: 90, type: 'Practice' }

describe('a check-in', () => {
  it('is five taps', () => {
    expect(getCheckInMissing({})).toHaveLength(5)
    expect(getCheckInMissing(checkIn)).toEqual([])
  })

  it('counts "none" as an answer, and never fills one in', () => {
    expect(getCheckInMissing({ ...checkIn, soreness: null })).toEqual(['soreness'])
    expect(getCheckInMissing({ ...checkIn, illnessSymptoms: null })).toEqual(['sick'])
  })

  it('asks where it hurts, and the two things safety needs, only when something hurts', () => {
    expect(getCheckInMissing({ ...checkIn, painConcern: true, painMap: {} })).toEqual(['painArea'])
    expect(getCheckInMissing({ ...checkIn, painConcern: true, painMap: { 'left-knee': 4 } })).toEqual(['painDetails'])
    expect(getCheckInMissing({ ...checkIn, painConcern: true, painDetails: { 'left-knee': { movementEffect: 'No effect', painType: 'Dull ache' } }, painMap: { 'left-knee': 4 } })).toEqual([])
  })

  it('reuses the same night of sleep for a second event that day', () => {
    const history = [{ date: '2026-12-29', eventId: 'game', sleep: 6, sleepQuality: 3 }]
    const second = { date: '2026-12-29', id: 'practice' }
    expect(getSleepAlreadyLogged(history, second, {})).toEqual({ sleep: 6, sleepQuality: 3 })
    expect(getSleepAlreadyLogged(history, second, { sleep: 8 })).toEqual({})
    expect(getSleepAlreadyLogged(history, { ...second, date: '2026-12-30' }, {})).toEqual({})
  })
})

describe('a checkout', () => {
  it('is six taps', () => {
    expect(getCheckoutMissing({})).toHaveLength(6)
    expect(getCheckoutMissing(checkout)).toEqual([])
  })

  it('needs nothing else when you didn’t go', () => expect(getCheckoutMissing({ amount: 'none' })).toEqual([]))
  it('asks for minutes only when they weren’t the planned ones', () => expect(getCheckoutMissing({ ...checkout, amount: 'less' })).toEqual(['minutes']))

  it('saves what the rest of the app reads', () => {
    expect(toCheckout(checkout, game)).toMatchObject({ actualMinutes: 90, heatSymptoms: [], newPain: false, painChange: 'Unchanged', participation: 'Full' })
    expect(toCheckout({ ...checkout, amount: 'less', minutes: '40' }, game)).toMatchObject({ actualMinutes: 40, participation: 'Partial' })
    expect(toCheckout({ ...checkout, amount: 'less', minutes: '40' }, practice)).toMatchObject({ participation: 'Stopped early' })
    expect(toCheckout({ amount: 'none' }, practice)).toMatchObject({ actualMinutes: 0, difficulty: 0, participation: 'Did not participate', postFatigue: null })
  })

  it('opens a saved checkout with the same taps', () => {
    const draft = { ...checkout, amount: 'less', minutes: '40', symptoms: ['Headache', 'Cramps'] }
    expect(fromCheckout(toCheckout(draft, game), game)).toMatchObject(draft)
  })

  it('doesn’t call pain they already had new', () => {
    const same = { ...checkout, painConcern: true, painDetails: { 'left-knee': { movementEffect: 'No effect', painTrend: 'Unchanged', painType: 'Dull ache' } }, painMap: { 'left-knee': 2 } }
    expect(toCheckout(same, game)).toMatchObject({ newPain: false, painChange: 'Unchanged' })
  })

  it('shows an older answer as the nearest choice', () => {
    expect(nearestOption([['A', 0], ['B', 2], ['C', 5]], 4)).toBe(5)
    expect(nearestOption([['A', 0]], null)).toBe(null)
  })

  it('works out the safety answers instead of asking them again', () => {
    const hurt = { ...checkout, painConcern: true, painDetails: { 'left-knee': { movementEffect: 'Limits how I move', painTrend: 'Worsening', painType: 'Dull ache' } }, painMap: { 'left-knee': 5 } }
    expect(toCheckout(hurt, game)).toMatchObject({ movementChanged: true, newPain: true, painChange: 'Slightly worse' })
    expect(toCheckout({ ...hurt, painConcern: false }, game)).toMatchObject({ movementChanged: false, painDetails: {}, painMap: {} })
  })
})
