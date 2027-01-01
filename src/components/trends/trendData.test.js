import { describe, expect, it } from 'vitest'
import { shiftDay } from '../../domain/painTrail'
import { READINESS_VERSION } from '../../domain/readiness/weights'
import { getHistoryDays } from '../../domain/history/days'
import { filterHistory } from './historyList'
import { getTrends } from './trendData'

const today = '2026-12-30'
const ago = (days) => shiftDay(today, -days)
const checkIn = (days, score, extra = {}) => ({ id: `in-${days}`, date: ago(days), eventId: `e${days}`, eventTitle: 'Practice', score, sleep: 8, recommendation: { readinessVersion: READINESS_VERSION, reasons: [{ label: 'short sleep' }] }, ...extra })
const checkout = (days, minutes) => ({ id: `out-${days}`, date: ago(days), eventId: `e${days}`, title: 'Practice', plannedType: 'Team practice', actualMinutes: minutes, difficulty: 6 })
const trends = (data) => getTrends({ period: '28', today, ...data })

describe('trends', () => {
  it('says nothing it does not know for a new athlete', () => {
    const result = trends({})
    expect(result.summary).toMatch(/^Keep checking in/)
    expect(result.readiness).toEqual({ normal: null, points: [] })
    expect(result.training.groups).toEqual([])
    expect(result.body).toEqual([])
    expect(result.sleep).toMatchObject({ count: 0, normal: null, recent: null })
  })

  it('sums up the last week against the weeks before it', () => {
    const history = [1, 3, 5].map((days) => checkIn(days, 62, { sleep: 6.5 })).concat([9, 12, 15, 18, 21, 24].map((days) => checkIn(days, 82)))
    const checkouts = [1, 3, 5].map((days) => checkout(days, 90)).concat([9, 15, 21].map((days) => checkout(days, 60)))
    const result = trends({ checkouts, history })
    expect(result.summary).toBe('You trained more and slept less last week, and readiness dipped.')
    expect(result.readiness.points.at(-1)).toMatchObject({ reasons: ['short sleep'], score: 62, words: 'Mostly ready' })
    expect(result.readiness.normal.high).toBe(82)
  })

  it('does not count skipped answers, old scores or a get-help day', () => {
    const history = [checkIn(1, null), checkIn(2, 70, { sleep: null }), checkIn(3, 5, { recommendation: { override: true, readinessVersion: READINESS_VERSION } }), checkIn(4, 50, { recommendation: {} })]
    const result = trends({ history })
    expect(result.readiness.points.map((point) => [point.score, point.isOld])).toEqual([[50, true], [70, false]])
    expect(result.sleep.count).toBe(3)
  })

  it('splits training by team once there are two', () => {
    const checkouts = [checkout(1, 60), checkout(2, 120)]
    expect(trends({ checkouts }).training.groups).toEqual(['Practice'])
    const schedule = [{ id: 'e1', association: 'Club' }, { id: 'e2', association: 'School' }]
    const { bars, groups } = trends({ checkouts, schedule }).training
    expect(groups).toEqual(['School', 'Club'])
    expect(bars.reduce((sum, bar) => sum + bar.total, 0)).toBe(3)
  })

  it('groups longer periods into weeks, then months', () => {
    const history = [checkIn(1, 80), checkIn(400, 80)]
    expect(trends({ history, period: '84' }).span.bins.length).toBeLessThan(14)
    expect(trends({ history, period: 'all' }).span.bins.length).toBeLessThan(16)
  })
})

describe('history filters', () => {
  const schedule = [{ id: 'e1', association: 'Club', type: 'Game' }, { id: 'e9', association: 'School', type: 'Team practice' }]
  const items = getHistoryDays({ checkouts: [checkout(1, 90)], history: [checkIn(1, 80), checkIn(9, 80)], schedule })
  const count = (filters) => filterHistory(items, { date: 'any', day: '', team: 'all', type: 'all', ...filters }, today).length

  it('filters by team, type and date together', () => {
    expect(count({})).toBe(2)
    expect(count({ team: 'Club' })).toBe(1)
    expect(count({ type: 'Team practice' })).toBe(1)
    expect(count({ date: '7' })).toBe(1)
    expect(count({ date: 'day', day: ago(9) })).toBe(1)
    expect(count({ date: '7', team: 'School' })).toBe(0)
  })
})
