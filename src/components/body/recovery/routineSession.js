// What a routine is saved as, and the small bits of text around each step.
import { EXERCISE_CATALOG_VERSION } from '../../../domain/recovery/exerciseCatalog'
import { normalizeRoutineType, routineSeconds } from '../../../domain/recovery/routineBuilder'

const doseOf = ({ id, reps, rest, seconds, set, side }) => ({ movementId: id, prescription: seconds ? { durationSeconds: seconds, restSeconds: rest, type: 'time' } : { reps, restSeconds: rest, type: 'reps' }, set, side })

export function buildSessionPayload({ equipment, latestCheckout, latestEvent, plannedSeconds, recordId, routine, startedAt, steps }) {
  return {
    associatedEventId: latestEvent?.id ?? null,
    equipment,
    generatedAt: routine.generatedAt ?? startedAt,
    generationContext: { catalogVersion: EXERCISE_CATALOG_VERSION, origin: recordId ? 'saved' : 'generated' },
    movementIds: steps.map(({ id }) => id),
    movementOrder: steps.map(({ key }) => key),
    plannedDurationSeconds: plannedSeconds,
    plannedPrescription: steps.map(doseOf),
    routineId: recordId,
    routineSnapshot: routine,
    routineType: normalizeRoutineType(routine.routineType),
    selectedTimeSeconds: plannedSeconds,
    sourceCheckoutId: latestCheckout?.id ?? null,
    startedAt,
    statedGoal: routine.goal,
    status: 'in_progress',
  }
}

export function buildCompletionPayload({ completed, finishedAt, hurtEvents, latestCheckout, latestEvent, plannedSeconds, routine, sessionId, skipped, startedAt, status, steps }) {
  const isDone = ({ key }) => completed.includes(key)
  const isSkipped = ({ key }) => !completed.includes(key) && skipped.includes(key)
  const actualSeconds = startedAt ? Math.max(0, Math.round((new Date(finishedAt) - new Date(startedAt)) / 1000)) : 0
  const { equipment: _equipment, startedAt: _startedAt, routineId: _routineId, ...planned } = buildSessionPayload({ latestCheckout, latestEvent, plannedSeconds, routine, startedAt, steps })
  return {
    ...planned,
    actualDurationSeconds: actualSeconds,
    completedAt: finishedAt,
    completedPrescription: steps.filter(isDone).map(doseOf),
    completionPercentage: Math.round((steps.filter(isDone).length / steps.length) * 100),
    details: { routineSnapshot: routine, type: 'mobility_routine' },
    exerciseCount: routine.exercises.length,
    exerciseStatuses: steps.map((step) => ({ movementId: step.id, set: step.set, side: step.side, status: isDone(step) ? 'completed' : isSkipped(step) ? 'skipped' : 'not_started' })),
    finishedAt,
    hurtEvents,
    id: sessionId,
    movementsCompleted: steps.filter(isDone).map(({ key }) => key),
    movementsSkipped: steps.filter(isSkipped).map(({ key }) => key),
    skipEvents: steps.filter(isSkipped).map(({ id, side }) => ({ movementId: id, occurredAt: finishedAt, side })),
    startedAt,
    status: status ?? (steps.every(isDone) ? 'completed' : 'partial'),
    type: 'mobility_routine',
  }
}

export function findNextIndex(steps, index, removedIds) {
  return steps.findIndex(({ id }, position) => position > index && !removedIds.includes(id))
}

// "set 1 of 2, left side"
export const stepLabel = ({ set, sets, side }) => [sets > 1 && `set ${set} of ${sets}`, side && `${side} side`].filter(Boolean).join(', ')
export const amountText = ({ reps, seconds }) => (seconds ? `${seconds} seconds` : `${reps} reps`)
export const formatSeconds = (value) => `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`

export function describeRoutine(routine) {
  const count = routine?.exercises?.length ?? 0
  const seconds = routine?.estimatedDurationSeconds ?? routineSeconds(routine?.exercises ?? [])
  return `${seconds ? `${Math.max(1, Math.round(seconds / 60))} min, ` : ''}${count} exercise${count === 1 ? '' : 's'}`
}
