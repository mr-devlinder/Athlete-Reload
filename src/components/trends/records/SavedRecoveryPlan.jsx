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
                      <span>{exercise.area ?? exercise.bodyRegion ?? 'Mobility'}</span>
                      <em>{amountOf(exercise)}</em>
                    </div>
                    <p>{exercise.steps?.length > 2 ? exercise.steps.join(' ') : exercise.instruction}</p>
                    {exercise.feel && <small><strong>Where you’ll feel it:</strong> {formatRecoveryCue(exercise.feel)}</small>}
                    {(exercise.mistake || exercise.avoid) && <small><strong>Watch out for:</strong> {exercise.mistake ?? formatRecoveryCue([exercise.avoid].flat()[0])}</small>}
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

function amountOf({ durationSeconds, eachSide, reps, seconds, sets, side }) {
  const time = seconds ?? durationSeconds
  return [sets > 1 && `${sets} sets`, time ? `${time} seconds` : reps && `${reps} reps`, eachSide ? 'each side' : side].filter(Boolean).join(', ')
}
