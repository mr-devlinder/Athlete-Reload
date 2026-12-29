import { getMovementById } from '../../../domain/recovery/exerciseCatalog'
import { estimateRoutineSeconds, expandUnilateralMovement, normalizeRoutineType } from '../../../domain/recovery/routineBuilder'

function hydrateExercise(selection) {
  const movement = getMovementById(selection?.movementId ?? selection?.id)
  if (!movement) return null
  const prescription = selection.prescription ?? selection.dose ?? movement.prescription
  const normalized = movement.prescriptionType === 'time'
    ? { type: 'time', durationSeconds: Number(prescription.durationSeconds) || movement.defaults.durationSeconds, sets: Number(prescription.sets) || 1, restSeconds: Number(prescription.restSeconds) || 0 }
    : { type: 'reps', reps: Number(prescription.reps) || movement.defaults.reps, sets: Number(prescription.sets) || 1, restSeconds: Number(prescription.restSeconds) || 0, secondsPerRep: movement.defaults.secondsPerRep }
  return { ...movement, prescription: normalized, side: selection?.side ?? movement.side }
}

export function hydrateRoutineStep(selection) {
  const movement = hydrateExercise(selection)
  return expandUnilateralMovement(movement)
}

export function buildSessionPayload({ exercises, latestCheckout, latestEvent, plannedSeconds, routine, routineRecordId, startedAt, equipmentAvailable }) {
  return { routineId: routineRecordId, routineType: normalizeRoutineType(routine.routineType), generatedAt: routine.generatedAt ?? new Date().toISOString(), startedAt, plannedDurationSeconds: plannedSeconds, selectedTimeSeconds: plannedSeconds, movementIds: exercises.map((exercise) => exercise.id), movementOrder: exercises.map(exerciseKey), plannedPrescription: exercises.map((exercise) => ({ movementId: exercise.id, side: exercise.side ?? null, prescription: exercise.prescription })), associatedEventId: latestEvent?.id ?? null, sourceCheckoutId: latestCheckout?.id ?? null, equipment: equipmentAvailable, statedGoal: routine.goal, status: 'in_progress', generationContext: { catalogVersion: exercises[0]?.catalogVersion ?? null, origin: routineRecordId ? 'saved' : 'generated' }, routineSnapshot: { ...routine, exercises } }
}

export function buildCompletionPayload({ actualSeconds, completed, exercises, finishedAt, hurtEvents, latestCheckout, latestEvent, plannedSeconds, routine, sessionId, skipped, startedAt, statusOverride }) {
  const completedExercises = exercises.filter((exercise) => completed.has(exerciseKey(exercise)))
  const skippedExercises = exercises.filter((exercise) => skipped.has(exerciseKey(exercise)))
  const movementsCompleted = completedExercises.map(exerciseKey)
  const movementsSkipped = skippedExercises.map(exerciseKey)
  const exerciseStatuses = exercises.map((exercise) => ({ movementId: exercise.id, side: exercise.side ?? null, status: completed.has(exerciseKey(exercise)) ? 'completed' : skipped.has(exerciseKey(exercise)) ? 'skipped' : 'not_started' }))
  return { id: sessionId, type: 'mobility_routine', routineType: normalizeRoutineType(routine.routineType), generatedAt: routine.generatedAt ?? null, startedAt, finishedAt, completedAt: finishedAt, plannedDurationSeconds: plannedSeconds, selectedTimeSeconds: plannedSeconds, actualDurationSeconds: actualSeconds, actualSeconds, movementIds: exercises.map((exercise) => exercise.id), movementOrder: exercises.map(exerciseKey), plannedPrescription: exercises.map((exercise) => ({ movementId: exercise.id, side: exercise.side ?? null, prescription: exercise.prescription })), completedPrescription: completedExercises.map((exercise) => ({ movementId: exercise.id, side: exercise.side ?? null, prescription: exercise.prescription })), movementsCompleted, movementsSkipped, exerciseStatuses, skipEvents: skippedExercises.map((exercise) => ({ movementId: exercise.id, side: exercise.side ?? null, occurredAt: finishedAt })), completionPercentage: exercises.length ? Math.round(movementsCompleted.length / exercises.length * 100) : 0, hurtEvents, associatedEventId: latestEvent?.id ?? null, sourceCheckoutId: latestCheckout?.id ?? null, statedGoal: routine.goal, status: statusOverride ?? (hurtEvents.length && movementsCompleted.length === 0 ? 'ended_for_pain' : movementsCompleted.length === exercises.length ? 'completed' : 'partial'), exerciseCount: exercises.length, generationContext: { catalogVersion: exercises[0]?.catalogVersion ?? null }, details: { type: 'mobility_routine', routineSnapshot: { ...routine, exercises } } }
}

export function extractRoutine(value) { return value?.routine?.routine ?? value?.routine ?? value?.plan?.routine ?? (value?.exercises ? value : null) }

export function exerciseKey(exercise) { return `${exercise.id}:${String(exercise.side ?? 'both').toLowerCase()}` }

export function findNextIndex(exercises, currentIndex, removedIds) { for (let next = currentIndex + 1; next < exercises.length; next += 1) if (!removedIds.has(exercises[next].id)) return next; return -1 }

export function formatBodyArea(exercise) { return exercise.targetAreas?.slice(0, 2).map(titleCase).join(' · ') || exercise.bodyRegions?.map(titleCase).join(' · ') || 'Full body' }

export function formatPrescription(exercise) { const side = /^(left|right)$/i.test(String(exercise.side ?? '')) ? ` · ${titleCase(exercise.side)}` : exercise.unilateral ? ' each side' : ''; return exercise.prescriptionType === 'time' ? `${exercise.prescription.durationSeconds} sec${side}` : `${exercise.prescription.reps} reps${side}` }

export function formatSeconds(value) { const seconds = Math.max(0, Number(value) || 0); return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}` }

export function formatElapsed(value) { const seconds = Math.max(0, Number(value) || 0); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` }

export function formatSavedRoutineMeta(routine) { if (!routine) return 'Unavailable'; const exercises = routine.exercises?.length ?? 0; const seconds = routine.estimatedDurationSeconds ?? estimateRoutineSeconds((routine.exercises ?? []).map(hydrateExercise).filter(Boolean)); return `${Math.max(1, Math.round(seconds / 60))} min · ${exercises} exercises` }

export function titleCase(value) { return String(value).replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase()) }

export function formatCue(value) { const text = String(value ?? '').trim().replace(/\s+/g, ' '); if (!text) return ''; const sentence = `${text.charAt(0).toUpperCase()}${text.slice(1)}`; return /[.!?]$/.test(sentence) ? sentence : `${sentence}.` }
