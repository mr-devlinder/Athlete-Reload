import { format, parseISO } from 'date-fns'
import { getRecoveryPriorities } from '../../../domain/recovery/recoveryPlanPresentation'
import { DecisionHeader, EventPlanReport } from '../../check-in/EventPlanModal'
import { RecoveryPlanCard } from '../../check-in/RecommendationCard'
import { SectionHeading } from '../../ui/SectionHeading'
import {
  findSavedRecoveryRoutine,
  formatCheckoutDate,
  formatHistoryDate,
  getCheckoutDetailSections,
  getPainDetailSections,
  getReadinessBand,
} from './recordDetails'
import { formatRecoveryPlanType, getRecoveryRoutineAreas, getRecoveryRoutineEquipment } from './recoveryPlanText'
import { SavedRecoveryPlan } from './SavedRecoveryPlan'
import { isOldScore, shortScore } from '../../../domain/readiness/scoreLabels'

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
    <div className="modal-backdrop ai-decision-backdrop history-modal-backdrop" onClick={onClose}>
      <section
        className="event-modal ai-decision-modal history-checkin-decision-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <DecisionHeader context={{ session: `${entry.eventTitle ?? entry.session} · ${formatHistoryDate(entry)}` }} onClose={onClose} />

        {entry.recommendation ? (
          <EventPlanReport
            checkIn={entry}
            recommendation={entry.recommendation}
          />
        ) : (
          <div className="history-readiness-summary">
            <div
              className={`score-ring ${getReadinessBand(entry.score)}`}
              style={{ '--score': `${entry.score}%` }}
            >
              <span>{shortScore(entry)}</span>
            </div>
            <div>
              <strong>{entry.eventTitle ?? entry.session}</strong>
              <p>{isOldScore(entry) ? 'Saved check-in, old score.' : 'Saved check-in.'}</p>
            </div>
          </div>
        )}

        {entry.note && (
          <div className="history-note ai-decision-history-note">
            <strong>Notes</strong>
            <p>{entry.note}</p>
          </div>
        )}
        <footer className="ai-decision-footer"><button className="primary-button" onClick={onClose} type="button">Close</button></footer>
      </section>
    </div>
  )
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
          <RecoveryPlanCard
            recommendation={entry.recommendation}
            session={entry.title}
          />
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
  const plan = entry.plan ?? {}
  const sections = plan.reportSections ?? []
  const priorities = getRecoveryPriorities(plan)
  const eventTitle = entry.contextSnapshot?.event?.title ?? entry.contextSnapshot?.checkout?.title ?? 'Post-event recovery'
  return <div className="modal-backdrop history-modal-backdrop" onClick={onClose}><section className="event-modal history-modal recovery-plan-record-modal glass-panel" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true"><div className="schedule-header"><SectionHeading eyebrow="Recovery Plan" title={eventTitle} /><button className="ghost-close" onClick={onClose} type="button">Close</button></div><p>{plan.summary}</p>{priorities.length > 0 && <section className="history-detail-section recovery-plan-priorities"><h3>{priorities.length} priorities</h3><ol>{priorities.map((priority) => <li key={priority}>{priority}</li>)}</ol></section>}<div className="history-recovery-plan-sections">{sections.filter((section) => section.id !== 'recovery-priorities').map((section) => <section className="history-detail-section" key={section.id}><h3>{section.title}</h3><p>{section.summary}</p>{section.items?.length > 0 && <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul>}</section>)}</div><footer className="ai-decision-footer"><button className="primary-button" onClick={onClose} type="button">Done</button></footer></section></div>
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
