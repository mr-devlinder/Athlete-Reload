import { describe, expect, it } from 'vitest'
import { exercises, getExerciseById, exerciseSeconds } from './exerciseCatalog'

describe('exercises', () => {
  it('has 150, each with its own guide', () => {
    expect(exercises).toHaveLength(150)
    expect(new Set(exercises.map(({ id }) => id)).size).toBe(150)
    for (const item of exercises) {
      expect(item.steps.length, item.name).toBeGreaterThanOrEqual(3)
      for (const field of ['feel', 'mistake', 'easier', 'harder']) expect(item[field], `${item.name} ${field}`).toMatch(/^[A-Z].{6,}\.$/)
      expect(item.muscles.length, item.name).toBeGreaterThan(0)
      expect(item.seconds || item.reps, item.name).toBeGreaterThan(0)
    }
  })

  it('never reuses a sentence about where you feel it', () => {
    const seen = new Map()
    for (const { feel, name } of exercises) seen.set(feel, [...(seen.get(feel) ?? []), name])
    expect([...seen.values()].filter((names) => names.length > 1)).toEqual([])
  })

  it('doesn’t talk in vague instructions', () => {
    for (const item of exercises) expect([...item.steps, item.feel, item.mistake].join(' '), item.name).not.toMatch(/gentle, broad|controlled|named|as named|pain-free range|engage|activate|neutral spine|proper form/i)
  })

  it('keeps the ids saved routines use', () => {
    for (const id of ['hip_90_90_switch', 'hip_90_90_hold', 'half_kneeling_hip_flexor_stretch', 'pigeon_stretch', 'copenhagen_plank_short_lever', 'worlds_greatest_stretch']) expect(getExerciseById(id)?.id).toBe(id)
  })

  it('counts both sides, every set and the rest between them', () => {
    const plank = getExerciseById('side_plank')
    expect(exerciseSeconds({ ...plank, rest: 30, sets: 2 })).toBe(2 * 2 * 25 + 30)
  })
})
