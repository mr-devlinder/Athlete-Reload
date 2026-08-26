import { describe, expect, it } from 'vitest'
import { buildDeterministicPlan, validateAndGuardPlan } from './coachingPlan'

const decision = {
  score: 72,
  status: 'adjust',
  label: 'Compromised readiness',
  summary: 'Sleep and training demand are the main constraints.',
  allowedTrainingModification: 'modified_volume',
  domains: [{ id: 'sleep', penalty: 18 }, { id: 'load', penalty: 16 }, { id: 'musculoskeletal', penalty: 0 }],
}

describe('coaching plan guard', () => {
  it('returns useful deterministic actions without a provider', () => {
    const plan = buildDeterministicPlan({ deterministicRecommendation: decision })
    expect(plan.actions.length).toBeGreaterThanOrEqual(2)
    expect(plan.actions.every((action) => action.evidenceId && action.stopOrModifyWhen)).toBe(true)
    expect(plan.actions.every((action) => ['before_event', 'during_event'].includes(action.horizon))).toBe(true)
  })

  it('keeps post-event horizons in checkout and recovery only', () => {
    const plan = buildDeterministicPlan({ requestType: 'post_checkout', deterministicRecommendation: decision })
    expect(plan.actions.every((action) => ['right_after', 'later_today', 'next_few_days'].includes(action.horizon))).toBe(true)
    expect(plan.actionHorizons.next_few_days).toBeTruthy()
  })

  it('does not allow a provider to add an unapproved action', () => {
    const fallback = buildDeterministicPlan({ deterministicRecommendation: decision })
    const guarded = validateAndGuardPlan({ explanation: 'Try this.', actions: [{ ...fallback.actions[0], actionId: 'train_harder' }, fallback.actions[1]] }, fallback, decision)
    expect(guarded.source).toBe('deterministic_fallback')
    expect(guarded.actions.some((action) => action.actionId === 'train_harder')).toBe(false)
  })

  it('rejects a provider that moves an event action into a recovery horizon', () => {
    const fallback = buildDeterministicPlan({ deterministicRecommendation: decision })
    const candidate = { explanation: 'Try this.', actions: fallback.actions.map((action, index) => index === 0 ? { ...action, horizon: 'later_today' } : action) }
    expect(validateAndGuardPlan(candidate, fallback, decision).source).toBe('deterministic_fallback')
  })

  it('rejects a check-in plan containing any post-event horizon even when the action shape is valid', () => {
    const fallback = buildDeterministicPlan({ requestType: 'check_in', deterministicRecommendation: decision })
    const candidate = { explanation: 'Try this.', actions: fallback.actions.map((action, index) => index === 0 ? { ...action, horizon: 'later_today' } : action) }
    expect(validateAndGuardPlan(candidate, fallback, decision, 'check_in').source).toBe('deterministic_fallback')
  })

  it('uses post-event safety horizons for a concerning checkout', () => {
    const safetyDecision = { ...decision, status: 'stop_and_seek_help', allowedTrainingModification: 'safety_review' }
    const plan = buildDeterministicPlan({ requestType: 'post_checkout', deterministicRecommendation: safetyDecision })
    expect(plan.actions.every((action) => ['right_after', 'later_today', 'next_few_days'].includes(action.horizon))).toBe(true)
    expect(plan.actions[0].actionId).toBe('post_event_safety')
  })

  it('never lets provider output escape a safety lock', () => {
    const safetyDecision = { ...decision, status: 'stop_and_seek_help', allowedTrainingModification: 'safety_review' }
    const fallback = buildDeterministicPlan({ deterministicRecommendation: safetyDecision })
    const guarded = validateAndGuardPlan({ explanation: 'You can train.', actions: [] }, fallback, safetyDecision)
    expect(guarded.actions[0].actionId).toBe('safety_pause')
  })
})
