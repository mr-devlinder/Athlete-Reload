import { describe, expect, it } from 'vitest'
import { getHistoryDays } from './days'

const event = (id, date, extra = {}) => ({ id, date, time: '09:00', title: 'Practice', type: 'Practice', ...extra })
const done = (id, date, extra = {}) => ({ id: `c-${id}`, eventId: id, date, participation: 'Full', actualMinutes: 90, difficulty: 6, plannedType: 'Practice', title: 'Practice', ...extra })

describe('history days', () => {
  const schedule = [event('a', '2026-12-29'), event('b', '2026-12-30'), event('c', '2026-12-31', { title: 'Futsal' }), event('x', '2027-01-01', { canceledAt: '2027-01-01T01:00:00Z' })]
  const checkouts = [done('a', '2026-12-29'), done('b', '2026-12-30'), done('c', '2026-12-31', { actualMinutes: 140, difficulty: 7, painMap: { 'right-ankle': 2 } })]
  const history = [
    { id: 'h', eventId: 'c', date: '2026-12-31', sleep: 7.5, painMap: { 'right-ankle': 1 }, fatigue: 4, soreArea: 'legs' },
    { id: 'n', date: '2027-01-01', sleep: 9, ready: 4 },
    { id: 'y', eventId: 'x', date: '2027-01-01' },
  ]
  const [day, ...rest] = getHistoryDays({ checkouts, history, schedule })

  it('lists one entry per day with activity, and none for the others', () => {
    expect([day.date, ...rest.map((item) => item.date)]).toEqual(['2026-12-31', '2026-12-30', '2026-12-29'])
  })

  it('titles the day by what happened and says what it shows', () => {
    expect(day.title).toBe('Long futsal on tired legs')
    expect(day.insights).toContain('Your right ankle went from 1 to 2 out of 10 during the practice.')
    expect(day.insights).toContain('That made 3 days of training in a row, 5.3 hours in all.')
    expect(day.next).toEqual(['You slept 9 hours.', 'You felt 4 out of 5 ready.'])
  })

  it('says nothing when there is nothing real to say', () => {
    expect(rest.at(-1).insights).toEqual([])
    expect(rest.at(-1).next).toEqual([])
  })
})
