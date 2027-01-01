import { describe, expect, it } from 'vitest'
import { getRoutineIdea } from './routineIdea'

const today = '2026-10-14'
const at = (time) => new Date(`${today}T${time}:00`)
const event = (id, time, type = 'Practice', extra = {}) => ({ date: today, expectedDuration: 90, id, load: 'Medium', time, type, ...extra })
const practice = event('practice', '18:00')
const game = event('game', '19:00', 'Game', { opponent: 'Lakeview' })
const done = (item, extra = {}) => ({ actualMinutes: 90, date: item.date, difficulty: 8, eventId: item.id, participation: 'Full', postFatigue: 3, postSoreness: 2, ...extra })
const idea = (time, schedule, checkouts = [], profile = { sport: 'Soccer' }, more = {}) => getRoutineIdea({ checkouts, now: at(time), profile, schedule, ...more })

describe('the routine for today', () => {
  it('picks what the day calls for', () => {
    expect(idea('16:30', [practice]).routineType).toBe('warm_up')
    expect(idea('20:00', [practice], [done(practice)]).routineType).toBe('session_recovery')
    expect(idea('10:00', [{ ...game, date: '2026-10-15' }]).routineType).toBe('light_recovery')
    expect(idea('10:00', [{ ...game, date: '2026-10-18' }]).routineType).toBe('strength')
  })

  it('doesn’t hand out strength work to someone who’s sore', () => {
    const yesterday = { ...game, date: '2026-10-13' }
    expect(idea('10:00', [yesterday], [done(yesterday, { postSoreness: 5 })]).routineType).toBe('light_recovery')
  })

  it('fits the sport', () => {
    expect(idea('20:00', [practice], [done(practice)]).focus).toContain('adductors')
    expect(idea('20:00', [practice], [done(practice)], { sport: 'Swimming' }).focus).toContain('deltoids')
  })

  it('says why, without claiming stretching speeds up recovery', () => {
    const all = {
      'after practice': idea('20:00', [practice], [done(practice)]),
      'before a game': idea('17:30', [game]),
      'day off, game tomorrow': idea('10:00', [{ ...game, date: '2026-10-15' }]),
      'free for days': idea('10:00', [{ ...game, date: '2026-10-18' }]),
      'nothing planned': idea('10:00', []),
      'sore swimmer': idea('10:00', [{ ...practice, date: '2026-10-13' }], [done({ ...practice, date: '2026-10-13' }, { postSoreness: 5 })], { sport: 'Swimming' }),
      'with a sore knee': idea('20:00', [practice], [done(practice)], { sport: 'Soccer' }, { painAreas: ['left-knee'] }),
    }
    const words = Object.fromEntries(Object.entries(all).map(([name, { title, why }]) => [name, `${title}. ${why}`]))
    expect(Object.values(words).join(' ')).not.toMatch(/recover faster|speed|flush|lactic|prevent/i)
    expect(words).toMatchSnapshot()
  })
})
