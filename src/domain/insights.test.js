import { describe, expect, it } from 'vitest'
import { getAthleteInsights } from './insights'

const today = '2026-08-28'
const on = (day, entry) => ({ date: `2026-08-${String(day).padStart(2, '0')}`, ...entry })
const knee = (day) => on(day, { bodyPart: 'Knee', side: 'left', severity: 4 })

describe('patterns', () => {
  it('says nothing without enough to go on', () => {
    expect(getAthleteInsights({ today, history: [on(20, { sleep: 5, score: 50 })], painReports: [knee(20), knee(20), knee(21)] })).toEqual([])
  })

  it('names what keeps happening', () => {
    const [pain] = getAthleteInsights({ today, painReports: [knee(18), knee(22), knee(26)] })
    expect(pain).toMatchObject({ kind: 'Pain', headline: 'Your left knee hurt on 3 days in the last 4 weeks. Worth showing your trainer.' })
    const [tired] = getAthleteInsights({ today, checkouts: [12, 19, 26].map((day) => on(day, { actualMinutes: 90, difficulty: 9, postFatigue: 5, plannedType: 'Match' })) })
    expect(tired).toMatchObject({ kind: 'Tiredness', headline: '3 hard games left you wiped out in the last 4 weeks.' })
    const [sick] = getAthleteInsights({ today, history: [20, 21, 22].map((day) => on(day, { illnessSymptoms: 2 })) })
    expect(sick.kind).toBe('Illness')
  })

  it('forgets anything older than four weeks', () => {
    const old = ['2026-05-01', '2026-05-03', '2026-05-05'].map((date) => ({ ...knee(1), date }))
    expect(getAthleteInsights({ today, painReports: old })).toEqual([])
    expect(getAthleteInsights({ today, painReports: [...old, knee(26)] })).toEqual([])
  })

  it('lets go of a pattern after two quiet weeks', () => {
    const painReports = [knee(3), knee(6), knee(14)]
    expect(getAthleteInsights({ today: '2026-08-27', painReports })).toHaveLength(1)
    expect(getAthleteInsights({ today, painReports })).toEqual([])
  })

  it('compares readiness after long and short nights', () => {
    const history = [20, 21, 22].map((day) => on(day, { sleep: 6, score: 60 })).concat([23, 24, 25].map((day) => on(day, { sleep: 8, score: 82 })))
    expect(getAthleteInsights({ today, history })[0]).toMatchObject({ kind: 'Sleep', sampleSize: 6 })
  })
})
