import { describe, expect, it } from 'vitest'
import { calculatePerformanceTargets } from './recommendationContext'

describe('calculatePerformanceTargets', () => {
  it('returns ranges and adds during-event fuel for long events', () => {
    const targets = calculatePerformanceTargets({ durationMinutes: 120, heat: { isHot: true }, intensity: 8, sweatRateMlPerHour: 700, weightKg: 70 })
    expect(targets.confidence).toBe('event-context')
    expect(targets.hydration.duringMlPerHour.low).toBeLessThanOrEqual(targets.hydration.duringMlPerHour.high)
    expect(targets.hydration.duringMlPerHour.high).toBeLessThanOrEqual(1000)
    expect(targets.fueling.duringCarbsGPerHour).toEqual({ low: 30, high: 60 })
    expect(targets.hydration.electrolytesUseful).toBe(true)
  })

  it('does not invent an hourly fluid target when measured sweat rate is unavailable', () => {
    const targets = calculatePerformanceTargets({ durationMinutes: 120, heat: { isHot: true }, intensity: 8, weightKg: 70 })
    expect(targets.hydration.duringMlPerHour).toBeNull()
    expect(targets.recovery.rehydrationMl).toBeNull()
    expect(targets.hydration.note).toContain('No measured sweat rate')
  })

  it('does not add during-event targets to a short mild session', () => {
    const targets = calculatePerformanceTargets({ durationMinutes: 30, heat: { isHot: false }, intensity: 4, weightKg: 60 })
    expect(targets.hydration.duringMlPerHour).toBeNull()
    expect(targets.fueling.duringCarbsGPerHour).toBeNull()
  })
})
