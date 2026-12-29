import { formatRecoveryCue } from './recoveryPlanText'

export function SavedRecoveryPlan({ plan }) {
  const routine = plan.routine

  return (
    <section className="history-detail-section saved-recovery-plan">
      <p className="eyebrow">Mobility routine plan</p>
      <h3>{routine?.routineName ?? routine?.title ?? 'Mobility routine'}</h3>
      {routine?.goal && <p className="saved-recovery-goal"><strong>Goal</strong>{routine.goal}</p>}
      {routine?.summary && <p className="saved-recovery-summary">{routine.summary}</p>}

      {routine?.exercises?.length > 0 && (
        <div className="saved-recovery-routine">
          <strong>{Math.max(1, Math.round(Number(routine.estimatedDurationSeconds ?? (routine.durationMinutes ? routine.durationMinutes * 60 : 600)) / 60))}-minute routine</strong>
          <ol>
            {routine.exercises.map((exercise, index) => (
              <li key={`${exercise.name}-${index}`}>
                <details className="saved-recovery-exercise">
                  <summary>
                    <b>{exercise.name}</b>
                  </summary>
                  <div className="saved-recovery-exercise-plan">
                    <div className="saved-recovery-exercise-meta">
                      <span>{exercise.type ?? 'Mobility'}</span>
                      <em>{exercise.side ?? 'Both sides'}{exercise.durationSeconds ? ` · ${exercise.durationSeconds}s` : exercise.reps ? ` · ${exercise.reps} reps` : ''}</em>
                    </div>
                    {exercise.instruction && <p>{exercise.instruction}</p>}
                    {exercise.feel && <small><strong>You Should Feel:</strong> {formatRecoveryCue(exercise.feel)}</small>}
                    {exercise.avoid && <small><strong>Avoid:</strong> {formatRecoveryCue(exercise.avoid)}</small>}
                    {exercise.why && <small><strong>Why it is included:</strong> {exercise.why}</small>}
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  )
}
