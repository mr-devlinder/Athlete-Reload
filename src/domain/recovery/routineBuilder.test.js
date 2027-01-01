import { describe, expect, it } from 'vitest'
import { exercises } from './exerciseCatalog'
import { buildRoutine, findExercises, getSteps, replaySavedRoutine, routineSeconds } from './routineBuilder'

const types = ['session_recovery', 'full_body', 'lower_body', 'upper_body', 'flexibility', 'strength', 'warm_up', 'light_recovery']
const names = (routine) => routine.exercises.map(({ name }) => name)
const stretch = ({ kind }) => kind === 'stretch'

describe('building a routine', () => {
  it.each(types.flatMap((type) => [5, 10, 20].map((minutes) => [type, minutes])))('fits %s in %i minutes', (routineType, minutes) => {
    const routine = buildRoutine({ minutes, routineType })
    expect(routine.exercises.length).toBeGreaterThanOrEqual(3)
    expect(Math.abs(routineSeconds(routine.exercises) - minutes * 60)).toBeLessThanOrEqual(minutes * 6)
  })

  it('gives each goal the work that fits it', () => {
    expect(buildRoutine({ routineType: 'warm_up' }).exercises.some(stretch)).toBe(false)
    expect(buildRoutine({ routineType: 'flexibility' }).exercises.every(stretch)).toBe(true)
    expect(buildRoutine({ routineType: 'strength' }).exercises.some(stretch)).toBe(false)
    expect(buildRoutine({ routineType: 'light_recovery' }).exercises.some(({ isHard, kind }) => isHard || kind === 'warmup')).toBe(false)
  })

  it('leans toward the muscles asked for', () => {
    const soccer = buildRoutine({ focus: ['adductors', 'hamstring'], routineType: 'session_recovery' })
    expect(soccer.exercises.filter(({ muscles }) => muscles.some((item) => ['adductors', 'hamstring'].includes(item))).length).toBeGreaterThanOrEqual(soccer.exercises.length / 2)
  })

  it('skips anything that loads what hurts', () => {
    for (const routineType of types) for (const item of buildRoutine({ painAreas: ['left-knee'], routineType }).exercises) {
      expect(item.name).not.toMatch(/squat|lunge|jump|hop|kneeling|pigeon|couch/i)
      expect(item.painAreas).not.toContain('knee')
    }
    expect(names(buildRoutine({ painAreas: ['right-hand'], routineType: 'upper_body' })).join()).not.toMatch(/wrist|plank|push-up/i)
  })

  it('only uses equipment you have', () => {
    expect(findExercises({ routineType: 'strength' }).every(({ equipment }) => !equipment)).toBe(true)
    expect(findExercises({ equipment: ['resistance_band'], routineType: 'strength' }).some(({ equipment }) => equipment === 'resistance_band')).toBe(true)
  })

  it('doesn’t give the same routine twice in a row', () => {
    const first = buildRoutine({ routineType: 'full_body' })
    const second = buildRoutine({ recentIds: first.exercises.map(({ id }) => id), routineType: 'full_body' })
    expect(names(second).filter((name) => names(first).includes(name)).length).toBeLessThan(second.exercises.length / 2)
  })

  it('works on just the areas you pick', () => {
    const routine = buildRoutine({ routineType: 'custom_mobility', targets: ['calves', 'tibialis', 'feet'] })
    expect(routine.exercises.every(({ muscles }) => muscles.some((item) => ['calves', 'tibialis', 'feet'].includes(item)))).toBe(true)
  })
})

describe('doing a routine', () => {
  const order = (steps) => steps.map(({ rest, set, side }) => `${rest ? `rest ${rest}, ` : ''}set ${set}${side ? ` ${side}` : ''}`)

  it('lists every set and side on its own', () => {
    expect(order(getSteps({ exercises: [{ id: 'side_plank', rest: 30, sets: 2 }] }))).toEqual(['set 1 left', 'set 1 right', 'rest 30, set 2 left', 'set 2 right'])
    expect(order(getSteps({ exercises: [{ id: 'dead_bug', rest: 30, sets: 2 }] }))).toEqual(['set 1', 'rest 30, set 2'])
  })

  it('says the side you’re on, not the one it was written for', () => {
    const [left, right] = getSteps({ exercises: [{ id: 'half_kneeling_hip_flexor_stretch' }] })
    expect(left).toMatchObject({ feel: expect.stringContaining('left hip'), side: 'left' })
    expect(left.steps[0]).toContain('Kneel on your left knee')
    expect(right).toMatchObject({ feel: expect.stringContaining('right hip'), side: 'right' })
    expect(right.steps[0]).toContain('Kneel on your right knee')
  })

  it('never tells you to switch sides when the app does it for you', () => {
    for (const { eachSide, name, steps } of exercises.filter((item) => item.eachSide)) expect(`${eachSide} ${steps.join(' ')}`, name).not.toMatch(/\bswitch\b|to the other side|do the other/i)
  })

  it('still plays routines saved before this', () => {
    const old = { exercises: [{ id: 'open_book', movementId: 'open_book', prescription: { reps: 6, sets: 1, type: 'reps' }, side: 'Left' }, { id: 'open_book', prescription: { reps: 6, sets: 1, type: 'reps' }, side: 'Right' }, { avoid: ['rushing'], id: 'retired_move', instructions: 'Do the old thing slowly.', name: 'Retired move', prescription: { durationSeconds: 30, type: 'time' }, shouldFeel: ['a stretch'] }] }
    const steps = getSteps(replaySavedRoutine({ routine: old }))
    expect(steps.map(({ name, side }) => [name, side])).toEqual([['Open Book', 'left'], ['Open Book', 'right'], ['Retired move', null]])
    expect(steps[0].reps).toBe(6)
    expect(steps[2]).toMatchObject({ seconds: 30, steps: ['Do the old thing slowly.'] })
    expect(new Set(steps.map(({ key }) => key)).size).toBe(3)
  })
})
