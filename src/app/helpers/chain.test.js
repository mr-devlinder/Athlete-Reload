import { describe, expect, it } from 'vitest'
import { getEventChain, readinessLine } from './chain'

const today = '2026-03-14'
const match = { id: 'match', date: today, time: '09:30', type: 'Game', title: 'League match', load: 'High', plannedMinutes: 90 }
const practice = { id: 'practice', date: today, time: '18:00', type: 'Team practice', title: 'Club practice', load: 'Medium' }
const tomorrow = { id: 'tomorrow', date: '2026-03-15', time: '18:00', type: 'Team practice', title: 'Practice', load: 'Medium' }
const checkIn = { eventId: 'match', date: today, createdAt: '2026-03-14T08:00:00', energy: 4, fatigue: 1, soreness: 1, stress: 1, sleep: 8, sleepQuality: 4, illnessSymptoms: 0, painMap: {} }
const checkout = { eventId: 'match', date: today, createdAt: '2026-03-14T11:30:00', actualMinutes: 90, difficulty: 9, postFatigue: 4, postSoreness: 3, painConcern: false, painMap: {} }
const data = { schedule: [match, practice, tomorrow], history: [checkIn], checkouts: [], todayIso: today }
const after = new Date(`${today}T12:00:00`)

describe('the chain', () => {
  it('lowers that evening once a hard morning match is checked out', () => {
    const before = getEventChain(data, after).get('practice')
    const changed = getEventChain({ ...data, checkouts: [checkout] }, after)
    const evening = changed.get('practice')

    expect(before.plan.label).toBe('Ready')
    expect(evening.plan.score).toBeLessThan(before.plan.score - 20)
    expect(evening.plan.label).not.toBe('Ready')
    expect(evening.change).toBe(`League match took this from ${before.plan.score} to ${evening.plan.score}`)
    expect(evening.turnaround).toBe('Short turnaround: 7 hours after League match')
    expect(readinessLine(evening)).toMatch(/so far$/)
    expect(changed.has('match')).toBe(false)
    expect(changed.get('tomorrow').plan.score).toBeLessThan(100)
  })

  it('rescores an event that was already checked in', () => {
    const early = { ...checkIn, eventId: 'practice' }
    const result = getEventChain({ ...data, history: [early, checkIn], checkouts: [checkout] }, after).get('practice')
    expect(result.checkedIn).toBe(true)
    expect(result.plan.label).not.toBe('Ready')
  })

  it('carries recent pain to the next day until it clears', () => {
    const report = { bodyPart: 'Knee', side: 'left', severity: 5, date: today }
    const only = { ...data, history: [], painReports: [report] }
    expect(getEventChain(only, after).get('tomorrow').plan.reasons.map((reason) => reason.label)).toContain('left knee pain')
    expect(getEventChain({ ...only, painReports: [report, { ...report, severity: 0, date: '2026-03-15' }] }, after).get('tomorrow').plan).toBeUndefined()
  })

  it('counts pain logged on the Body tab after the check-in', () => {
    const report = { bodyPart: 'Left knee', side: 'left', severity: 6, date: today, sourceType: 'manual', createdAt: '2026-03-14T11:00:00' }
    const before = getEventChain(data, after).get('practice').plan.score
    expect(getEventChain({ ...data, painReports: [report] }, after).get('practice').plan.score).toBeLessThan(before)
    expect(getEventChain({ ...data, painReports: [{ ...report, createdAt: '2026-03-14T07:00:00' }] }, after).get('practice').plan.score).toBe(before)
  })

  it('shows nothing for an athlete it knows nothing about', () => {
    expect(getEventChain({ ...data, history: [] }, after).get('practice').plan).toBeUndefined()
  })
})
