// Picks exercises for a goal, a length and a body, then lays them out one set at a time.
import { EXERCISE_CATALOG_VERSION, exercises, exerciseSeconds, getExerciseById } from './exerciseCatalog'

const MOVE_SECONDS = 10
const lower = ['gluteal', 'hip-flexors', 'adductors', 'hamstring', 'quadriceps', 'calves', 'tibialis', 'feet']
const upper = ['upper-back', 'deltoids', 'chest', 'triceps', 'biceps', 'neck', 'trapezius', 'forearm']

// What each goal may use, which kinds come first, and how long to rest between sets.
const goals = {
  custom_mobility: { kinds: ['mobility', 'strength', 'stretch'], name: 'Your areas', rest: 20, sets: 1 },
  flexibility: { kinds: ['stretch'], name: 'Get more flexible', rest: 10, sets: 2 },
  full_body: { kinds: ['mobility', 'strength', 'stretch'], name: 'Whole body', rest: 20, sets: 1 },
  light_recovery: { easy: true, kinds: ['mobility', 'stretch'], name: 'Easy movement', rest: 10, sets: 1 },
  lower_body: { kinds: ['mobility', 'strength', 'stretch'], muscles: lower, name: 'Lower body', rest: 20, sets: 1 },
  session_recovery: { easy: true, kinds: ['mobility', 'stretch'], name: 'Loosen up', rest: 10, sets: 1 },
  strength: { kinds: ['balance', 'strength'], name: 'Strength', rest: 30, sets: 2 },
  upper_body: { kinds: ['mobility', 'strength', 'stretch'], muscles: upper, name: 'Upper body', rest: 20, sets: 1 },
  warm_up: { easy: true, kinds: ['mobility', 'strength', 'warmup'], name: 'Warm-up', rest: 0, sets: 1 },
}

export const normalizeRoutineType = (value) => (goals[value] ? value : 'full_body')

export function findExercises({ equipment = [], painAreas = [], routineType = 'full_body', targets = [] } = {}) {
  const goal = goals[normalizeRoutineType(routineType)]
  // "left-knee" is about knees.
  const hurts = new Set(painAreas.flatMap((area) => String(area).split('-')))
  const wanted = targets.length ? targets : goal.muscles
  return exercises.filter((exercise) => goal.kinds.includes(exercise.kind)
    && !(goal.easy && exercise.isHard)
    && (!exercise.equipment || equipment.includes(exercise.equipment))
    && !exercise.painAreas.some((area) => hurts.has(area))
    && (!wanted || exercise.muscles.some((muscle) => wanted.includes(muscle))))
}

export const routineSeconds = (list) => list.reduce((total, exercise) => total + exerciseSeconds(exercise), 0) + Math.max(0, list.length - 1) * MOVE_SECONDS

export function buildRoutine({ focus = [], minutes = 10, recentIds = [], routineType = 'full_body', title, why, ...filters } = {}) {
  const type = normalizeRoutineType(routineType)
  const goal = goals[type]
  const target = Math.max(5, Math.min(30, Number(minutes) || 10)) * 60
  const recent = new Set(recentIds)
  const sets = minutes < 8 ? 1 : goal.sets
  const pool = findExercises({ ...filters, routineType: type }).map((exercise) => ({ ...exercise, rest: goal.rest, sets }))

  // Take turns between kinds and areas, so it isn't five hip stretches in a row.
  const chosen = []
  while (pool.length) {
    const score = (exercise) => (exercise.muscles.filter((muscle) => focus.includes(muscle)).length ? 5 : 0)
      - (recent.has(exercise.id) ? 8 : 0)
      - chosen.filter(({ area }) => area === exercise.area).length * 2
      - (chosen.filter(({ kind }) => kind === exercise.kind).length / (chosen.length || 1)) * 3
      - chosen.filter(({ muscles }) => muscles[0] === exercise.muscles[0]).length
    const best = pool.reduce((winner, exercise) => (score(exercise) > score(winner) ? exercise : winner))
    pool.splice(pool.indexOf(best), 1)
    if (routineSeconds([...chosen, best]) <= target * 1.05) chosen.push(best)
    if (routineSeconds(chosen) >= target * 0.97) break
  }

  const list = inOrder(fillTime(chosen, target), type)
  return {
    catalogVersion: EXERCISE_CATALOG_VERSION,
    estimatedDurationSeconds: routineSeconds(list),
    exercises: list,
    goal: why ?? '',
    routineName: title ?? goal.name,
    routineType: type,
  }
}

// Not enough to fill the time, such as with a few sore spots: do another set.
function fillTime(list, target) {
  const filled = [...list]
  for (let index = 0, added = false; filled.length && routineSeconds(filled) < target * 0.92; index += 1) {
    const spot = index % filled.length
    if (spot === 0 && index && !added) break
    if (spot === 0) added = false
    const more = { ...filled[spot], sets: filled[spot].sets + 1 }
    const next = filled.with(spot, more)
    if (more.sets <= 4 && routineSeconds(next) <= target * 1.05) { filled[spot] = more; added = true }
  }
  return filled
}

// Moving first and stretching last, and standing before the floor so nobody gets up and down.
function inOrder(list, type) {
  const kinds = type === 'warm_up' ? ['mobility', 'strength', 'balance', 'warmup'] : ['warmup', 'mobility', 'balance', 'strength', 'stretch']
  return [...list].sort((first, second) => kinds.indexOf(first.kind) - kinds.indexOf(second.kind)
    || (type === 'warm_up' ? second.position - first.position : first.position - second.position))
}

// One step for every set and side: set 1 left, set 1 right, rest, set 2 left.
export function getSteps(routine) {
  const seen = new Map()
  return (routine?.exercises ?? []).flatMap((saved) => {
    const exercise = withSaved(saved)
    if (!exercise) return []
    const sides = exercise.side ? [exercise.side] : exercise.eachSide ? ['left', 'right'] : [null]
    return Array.from({ length: exercise.sets }, (_, index) => index + 1).flatMap((set) => sides.map((side, position) => {
      const name = `${exercise.id}:${side ?? 'both'}:${set}`
      seen.set(name, (seen.get(name) ?? 0) + 1)
      return { ...forSide(exercise, side), key: seen.get(name) > 1 ? `${name}:${seen.get(name)}` : name, rest: set > 1 && position === 0 ? exercise.rest : 0, set, side }
    }))
  })
}

const swapSides = (text) => text?.replace(/\b(left|right)\b/gi, (word) => ({ Left: 'Right', Right: 'Left', left: 'right', right: 'left' })[word])

function forSide(exercise, side) {
  if (!side || !exercise.writtenSide || side === exercise.writtenSide) return exercise
  const swapped = Object.fromEntries(['easier', 'feel', 'harder', 'mistake'].map((field) => [field, swapSides(exercise[field])]))
  return { ...exercise, ...swapped, steps: exercise.steps.map(swapSides) }
}

// Routines saved before exercises were rewritten listed each side on its own, and may use
// an exercise that's since been taken out. Those keep the words they were saved with.
function withSaved(saved) {
  const known = getExerciseById(saved?.id ?? saved?.movementId)
  const dose = saved?.prescription ?? saved?.dose ?? {}
  const side = /^(left|right)$/i.test(saved?.side ?? '') ? saved.side.toLowerCase() : null
  if (!known && !saved?.name) return null
  const base = known ?? { area: '', eachSide: Boolean(saved.unilateral), feel: '', id: saved.id ?? saved.name, kind: 'mobility', muscles: [], name: saved.name, painAreas: [], secondsPerRep: 4, steps: [saved.instructions ?? saved.instruction].filter(Boolean) }
  const isTimed = known ? Boolean(known.seconds) : dose.type === 'time' || Boolean(saved.durationSeconds)
  return {
    ...base,
    reps: isTimed ? null : Number(saved.reps ?? dose.reps) || base.reps || 10,
    rest: Number(saved.rest ?? dose.restSeconds) || 0,
    seconds: isTimed ? Number(saved.seconds ?? dose.durationSeconds ?? saved.durationSeconds) || base.seconds || 30 : null,
    sets: side ? 1 : Number(saved.sets ?? dose.sets) || 1,
    side,
  }
}

export function replaySavedRoutine(record) {
  const routine = record?.routine?.routine ?? record?.routine ?? record?.plan?.routine ?? (record?.exercises ? record : null)
  return routine ? structuredClone(routine) : null
}
