import { describe, expect, it } from 'vitest'
import { getCheckoutRecommendation } from '../checkoutRecommendation'

const today = '2026-10-14'
const training = { date: today, time: '07:00', type: 'Team training' }
const final = { date: today, time: '19:00', type: 'Match', eventSubtype: 'Final', opponent: 'Northside' }
const checkout = { actualMinutes: 90, difficulty: 9, participation: 'Full', postFatigue: 4, postSoreness: 4 }
const profile = { dateOfBirth: '2005-05-02', weightKg: 70 }
const say = (time, next = final, extra = {}) => getCheckoutRecommendation({ ...checkout, ...extra }, training, next, { now: new Date(`${today}T${time}:00`), profile }).message

describe('checkout message', () => {
  it('says how it went and what comes next', () => {
    expect(say('08:40').why).toBe('That was an all-out 90 minutes of practice, and you’re wiped and sore.')
    expect(say('08:40').todo).toMatch(/^Eat in the next hour.*The final vs Northside is at 7 PM\.$/)
  })

  it('counts from when the session ended, not from a late checkout', () => {
    expect(say('15:30').todo).toMatch(/^If you haven’t eaten since/)
    expect(say('15:30').todo).not.toContain('carbs per hour')
    expect(say('08:40', { ...final, time: '11:30' }).todo).toContain('carbs per hour')
  })

  it('uses the fixed message when something needs checking', () => {
    expect(say('08:40', final, { heatSymptoms: ['Chest pain'] })).toMatchObject({ todo: expect.stringContaining('athletic trainer'), why: '' })
  })

  it('tells a pitcher how long to rest their arm, from Pitch Smart', () => {
    const pitched = (pitches, age) => getCheckoutRecommendation({ ...checkout, sportWorkload: { pitches } }, { ...training, type: 'Game' }, null, { now: new Date(`${today}T08:40:00`), profile: { age } }).message.todo
    expect(pitched(70, 17)).toContain('You threw 70 pitches, so don’t pitch for 3 days.')
    expect(pitched(76, 16)).toContain('4 days')
    expect(pitched(35, 17)).toContain('1 day.')
    expect(pitched(20, 17)).not.toContain('pitch')
    expect(pitched(70, 30)).not.toContain('pitch')
  })

  it('says what to do about cramps', () => {
    expect(getCheckoutRecommendation({ ...checkout, cramping: true }, training, null, { now: new Date(`${today}T08:40:00`) }).message.todo).toContain('You cramped')
  })
})
