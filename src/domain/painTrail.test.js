import { describe, expect, it } from 'vitest'
import { getAreasToAsk, getPainTrails, getSoreAreaIds } from './painTrail'

const today = '2026-12-30'
const knee = (day, severity, extra = {}) => ({ bodyPart: 'Left knee', side: 'left', date: `2026-12-${day}`, severity, sourceType: 'check_in', createdAt: `2026-12-${day}T09:00:00Z`, ...extra })
const trailOf = (painReports, extra) => getPainTrails({ painReports, today, ...extra })[0]

describe('the pain trail', () => {
  it('counts the days it hurt and says when it has gone on for a while', () => {
    const trail = trailOf([17, 18, 19, 21, 22, 23, 26, 28, 29].map((day) => knee(day, 4)))
    expect(trail).toMatchObject({ id: 'left-knee', label: 'Left knee', current: 4, hurtCount: 9, runStart: '2026-12-17', ongoing: true })
    expect(trailOf([knee(28, 4), knee(29, 4)]).ongoing).toBe(false)
  })

  it('keeps a day with nothing logged apart from a day without pain', () => {
    const trail = trailOf([knee(28, 4)], { history: [{ date: '2026-12-29' }] })
    expect(trail.severityOn('2026-12-28')).toBe(4)
    expect(trail.severityOn('2026-12-29')).toBe(0)
    expect(trail.severityOn('2026-12-27')).toBeNull()
  })

  it('starts a new run after a long gap', () => {
    const old = { ...knee(28, 6), date: '2026-11-01' }
    expect(trailOf([old, knee(28, 4), knee(29, 3)])).toMatchObject({ runStart: '2026-12-28', peak: 6 })
  })

  it('lets a hand-logged correction replace the last one, but not a check-in', () => {
    const byHand = (severity, hour) => knee(29, severity, { sourceType: 'manual', createdAt: `2026-12-29T${hour}:00:00Z` })
    expect(trailOf([byHand(8, 10), byHand(3, 11)]).severityOn('2026-12-29')).toBe(3)
    expect(trailOf([knee(29, 4), byHand(0, 20)])).toMatchObject({ current: 0, lastHurt: '2026-12-29' })
  })

  it('asks only about recent pain that has no answer today', () => {
    const trails = getPainTrails({ painReports: [knee(29, 4)], today })
    expect(getAreasToAsk(trails, { today })).toHaveLength(1)
    expect(getAreasToAsk(trails, { today, history: [{ date: today }] })).toHaveLength(0)
    expect(getAreasToAsk(trails, { today, painIssues: [{ bodyPart: 'Left knee', side: 'left', status: 'resolved' }] })).toHaveLength(0)
    expect(getAreasToAsk(getPainTrails({ painReports: [knee(20, 4)], today }), { today })).toHaveLength(0)
    expect(getSoreAreaIds(trails, today)).toEqual(['left-knee'])
  })
})
