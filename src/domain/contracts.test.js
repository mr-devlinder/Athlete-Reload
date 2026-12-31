import { describe, expect, it } from 'vitest'
import { createStructuredRecommendation } from './contracts'

describe('saved plans', () => {
  it('keeps reasons structured and the words together', () => {
    const plan = createStructuredRecommendation({ message: { todo: 'Eat by 4 PM.', why: 'You only got 5 hours of sleep.' }, reasons: ['Short sleep (5 hr)'], score: 72 })
    expect(plan).toMatchObject({ status: 'adjust', summary: 'You only got 5 hours of sleep. Eat by 4 PM.' })
    expect(plan.reasons[0].label).toBe('Short sleep (5 hr)')
  })
})
