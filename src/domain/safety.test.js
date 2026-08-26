import { describe, expect, it } from 'vitest'
import { evaluateSafety, hasStopFinding } from './safety'

describe('safety findings', () => {
  it('stops for concerning neurological symptoms', () => expect(hasStopFinding(evaluateSafety({ painType: 'Numbness' }))).toBe(true))
  it('does not invent findings for a clean report', () => expect(evaluateSafety({ pain: 0, fatigue: 1 })).toEqual([]))
  it('evaluates every selected pain area, not only the primary one', () => {
    const findings = evaluateSafety({
      painMap: { 'left-knee': 5, 'right-shoulder': 2 },
      painDetails: { 'right-shoulder': { painType: 'Numbness' } },
    })
    expect(hasStopFinding(findings)).toBe(true)
  })
  it('stops when a symptom prevents normal movement', () => {
    expect(hasStopFinding(evaluateSafety({
      painMap: { 'left-ankle': 4 },
      painDetails: { 'left-ankle': { movementEffect: 'I cannot perform the movement' } },
    }))).toBe(true)
  })
})
