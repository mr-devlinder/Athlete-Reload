import { describe, expect, it } from 'vitest'
import { createStructuredRecommendation } from './contracts'

describe('recommendation contracts', () => {
  it('turns plain text into structured reasons and actions', () => {
    const recommendation = createStructuredRecommendation({ score: 72, label: 'Controlled Training', reasons: ['short sleep'], focus: ['Easy start'], avoid: ['Extra sprints'] })
    expect(recommendation.status).toBe('adjust')
    expect(recommendation.reasons[0].label).toBe('short sleep')
    expect(recommendation.actions[0].instruction).toBe('Easy start')
    expect(recommendation.warnings[0].message).toBe('Extra sprints')
  })
})
