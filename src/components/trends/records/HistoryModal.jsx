import { format, parseISO } from 'date-fns'
import { eventTitle } from '../../../domain/voice/words'
import { PlanSummary } from '../../check-in/PlanSummary'
import { SectionHeading } from '../../ui/SectionHeading'
import {
  findSavedRecoveryRoutine,
  formatCheckoutDate,
  formatHistoryDate,
  getCheckoutDetailSections,
  getPainDetailSections,
} from './recordDetails'
import { formatRecoveryPlanType, getRecoveryRoutineAreas, getRecoveryRoutineEquipment } from './recoveryPlanText'
import { SavedRecoveryPlan } from './SavedRecoveryPlan'
import { shortScore } from '../../../domain/readiness/scoreLabels'

export function HistoryModal({ entry, onClose, savedRoutines }) {
  if (entry.historyKind === 'checkout') {
    return <CheckoutHistoryModal entry={entry} onClose={onClose} />
  }

  if (entry.historyKind === 'recovery-completion') {
    return <RecoveryCompletionHistoryModal entry={entry} onClose={onClose} savedRoutines={savedRoutines} />
  }

  if (entry.historyKind === 'mobility-routine') {
    return <RecoveryCompletionHistoryModal entry={entry} onClose={onClose} savedRoutines={savedRoutines} />
  }

  if (entry.historyKind === 'recovery-plan') {
    return <RecoveryPlanRecordModal entry={entry} onClose={onClose} />
  }

  return (
    <div className="modal-backdrop history-modal-backdrop" onClick={onClose}>
      <section aria-modal="true" className="event-modal history-modal glass-panel" onClick={(event) => event.stopPropagation()} role="dialog">
        <div className="schedule-header">
          <SectionHeading eyebrow={formatHistoryDate(entry)} title={entry.eventTitle ?? entry.session ?? 'Check-in'} />
          <button className="ghost-close" onClick={onClose} type="button">Close</button>
        </div>
        <PlanSummary correction={entry.correction} plan={entry.recommendation ?? { label: shortScore(entry), message: {} }} />
        <dl className="plan-answers">{getAnswers(entry).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {entry.note && <div className="history-note"><strong>Notes</strong><p>{entry.note}</p></div>}
      </section>
    </div>
  )
}

function getAnswers(entry) {
  const pain = Math.max(0, Number(entry.pain) || 0, ...Object.values(entry.painMap ?? {}).map((value) => Number(value) || 0))
  const outOf = (value, most) => (value == null || value === '' ? null : `${Number(value)} of ${most}`)
  return [
    ['Ready', outOf(entry.ready, 5)],
    ['Energy', outOf(entry.energy, 5)],
    ['Tiredness', outOf(entry.fatigue, 5)],
    ['Soreness', outOf(entry.soreness, 5)],
    ['Stress', outOf(entry.stress, 5)],
    ['Sleep', entry.sleep == null ? null : `${Number(entry.sleep)} hr`],
    ['Sleep quality', outOf(entry.sleepQuality, 5)],
    ['Worst pain', pain ? `${pain} of 10` : 'None'],
  ].filter(([, value]) => value !== null)
}

function CheckoutHistoryModal({ entry, onClose }) {
  const detailSections = getCheckoutDetailSections(entry)
  const painSections = getPainDetailSections(entry)

  return (
    <div className="modal-backdrop history-modal-backdrop" onClick={onClose}>
      <section
        className="event-modal history-modal glass-panel"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="schedule-header">
          <SectionHeading
            eyebrow={formatCheckoutDate(entry)}
            title="Checkout details."
          />
          <button className="ghost-close" onClick={onClose} type="button">
            Close
          </button>
        </div>

        {entry.recommendation && (
          <PlanSummary plan={entry.recommendation} showScore={false} />
        )}

        <div className="history-detail-sections">
          {detailSections.map((section) => (
            <section className="history-detail-section" key={section.title}>
              <h3>{section.title}</h3>
              <div className="history-detail-grid">
                {section.items.map(([label, value]) => (
                  <span key={label}>
                    <strong>{label}</strong>
                    {value}
                  </span>
                ))}
              </div>
            </section>
          ))}

          {painSections.length > 0 && (
            <section className="history-detail-section">
              <h3>Post-event pain map</h3>
              <div className="history-pain-stack">
                {painSections.map((section) => (
                  <article className="history-pain-card" key={section.title}>
                    <strong>{section.title}</strong>
                    <div className="history-detail-grid">
                      {section.items.map(([label, value]) => (
                        <span key={label}>
                          <strong>{label}</strong>
                          {value}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </section>
    </div>
  )
}

function RecoveryPlanRecordModal({ entry, onClose }) {
  const event = entry.contextSnapshot?.event ?? entry.contextSnapshot?.checkout
  return (
    <div className="modal-backdrop history-modal-backdrop" onClick={onClose}>
      <section aria-modal="true" className="event-modal history-modal glass-panel" onClick={(event) => event.stopPropagation()} role="dialog">
        <div className="schedule-header">
          <SectionHeading eyebrow="Recovery plan" title={event ? eventTitle(event) : 'After your session'} />
          <button className="ghost-close" onClick={onClose} type="button">Close</button>
        </div>
        <PlanSummary plan={entry.plan ?? { label: 'Nothing saved' }} showScore={false} />
      </section>
    </div>
  )
}

function RecoveryCompletionHistoryModal({ entry, onClose, savedRoutines }) {
  const routine = entry.details?.routineSnapshot ?? entry.details?.plan?.routine ?? {}
  const plan = { routine, planType: entry.routineType }
  const savedRoutine = findSavedRecoveryRoutine(savedRoutines, plan, entry.sourceCheckoutId)

  return (
    <div className="modal-backdrop history-modal-backdrop" onClick={onClose}>
      <section
        className="event-modal history-modal recovery-history-modal glass-panel"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="schedule-header">
          <SectionHeading eyebrow="Mobility Routine" title={routine.routineName ?? routine.title ?? 'Mobility routine'} />
          <button className="ghost-close" onClick={onClose} type="button">Close</button>
        </div>
        <div className="history-detail-grid recovery-history-summary">
          <span><strong>Finished</strong>{format(parseISO(entry.finishedAt ?? entry.completedAt), 'MMM d, yyyy · h:mm a')}</span>
          <span><strong>Routine type</strong>{formatRecoveryPlanType(entry.routineType ?? plan?.planType)}</span>
          <span><strong>Routine length</strong>{Math.max(1, Math.round(Number(entry.plannedDurationSeconds ?? routine.estimatedDurationSeconds ?? 0) / 60))} min</span>
          <span><strong>Exercises</strong>{plan?.routine?.exercises?.length ?? entry.details?.exerciseCount ?? 'Not recorded'}</span>
          <span><strong>Completion</strong>{entry.completionPercentage == null ? 'Not measured' : `${Math.round(entry.completionPercentage)}%`}</span>
          <span><strong>Completed / skipped</strong>{entry.movementsCompleted?.length ?? 0} / {entry.movementsSkipped?.length ?? 0}</span>
          <span><strong>Body areas</strong>{getRecoveryRoutineAreas(plan?.routine)}</span>
          <span><strong>Equipment</strong>{getRecoveryRoutineEquipment(plan?.routine)}</span>
        </div>
        {entry.hurtEvents?.length > 0 && <section className="history-detail-section"><h3>Movement safety notes</h3><ul>{entry.hurtEvents.map((event, index) => <li key={`${event.movementId ?? event.exercise ?? 'movement'}-${index}`}>{event.exercise ?? event.movementId ?? 'Movement'}: {String(event.response ?? 'pain reported').replaceAll('_', ' ')}. Action: {String(event.actionTaken ?? 'stopped').replaceAll('_', ' ')}</li>)}</ul></section>}
        {routine?.exercises?.length ? <SavedRecoveryPlan plan={plan} /> : <p>No saved mobility sequence is available.</p>}
        {savedRoutine?.isFavorite && <p className="recovery-saved-message">Saved in your routine library.</p>}
      </section>
    </div>
  )
}
