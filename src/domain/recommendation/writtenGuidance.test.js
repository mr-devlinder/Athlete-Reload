import { describe, expect, it } from 'vitest'
import { getRecommendation } from '../../utils/readiness'
import { addWrittenGuidance } from './writtenGuidance'

const decision = { score: 72, status: 'adjust', label: 'Normal readiness', domains: [{ id: 'load', penalty: 16 }] }
const ids = (plan) => plan.coachingActions.map((action) => action.actionId)

describe('written guidance', () => {
  it('keeps the decision and adds complete actions', () => {
    const plan = addWrittenGuidance(decision)
    expect(plan).toMatchObject({ score: 72, status: 'adjust', label: 'Normal readiness' })
    expect(ids(plan)).toContain('protect_volume')
    expect(plan.coachingActions.every((action) => action.steps.length >= 2 && action.stopOrModifyWhen)).toBe(true)
  })

  it('keeps event advice and recovery advice apart', () => {
    expect(Object.keys(addWrittenGuidance(decision).actionHorizons)).toEqual(['before_event', 'during_event'])
    expect(Object.keys(addWrittenGuidance(decision, { requestType: 'post_checkout' }).actionHorizons)).toEqual(['right_after', 'later_today', 'next_few_days'])
  })

  it('adds food and fluids only when they are behind', () => {
    expect(ids(addWrittenGuidance({ ...decision, domains: [] }, { fuelStatus: 'behind', hydrationStatus: 'behind' }))).toEqual(expect.arrayContaining(['familiar_fuel', 'familiar_fluids']))
    expect(ids(addWrittenGuidance(decision, { fuelStatus: 'insufficient-data' }))).not.toContain('familiar_fuel')
  })

  it('replaces training advice when a safety answer needs review', () => {
    expect(ids(addWrittenGuidance({ ...decision, status: 'stop_and_seek_help' }))).toEqual(['safety_pause', 'monitor_symptoms'])
    expect(ids(addWrittenGuidance({ ...decision, redFlag: true }, { requestType: 'recovery_plan' }))[0]).toBe('post_event_safety')
  })

  it('works from a real check-in', () => {
    const plan = addWrittenGuidance(getRecommendation({ energy: 4, fatigue: 1, soreness: 1, stress: 1, sleep: null, sleepQuality: null, pain: 0, painMap: {}, illnessSymptoms: 0, session: 'Team practice' }))
    expect(plan.dataQuality.missingDomains).toContain('sleep')
    expect(plan.coachingActions.length).toBeGreaterThan(1)
  })
})
