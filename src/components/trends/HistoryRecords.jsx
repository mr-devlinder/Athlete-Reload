import { format, parseISO } from 'date-fns'
import { useState } from 'react'
import { getRecoveryPriorities } from '../../domain/recovery/recoveryPlanPresentation'
import { AppIcon } from '../ui/AppIcon'
import { Menu } from '../ui/overlays/OverlayPrimitives'
import { formatCheckoutDate, formatHistoryDate, getReadinessBand } from './records/recordDetails'
import { isOldScore, shortScore } from '../../domain/readiness/scoreLabels'

export function HistoryGroup({ checkouts, checkIns, onDeleteEntry, onSelectEntry, recoveryCompletions, recoveryPlans, visibleKinds = ['check-in', 'checkout', 'recovery-plan', 'mobility-routine'] }) {
  const recoveryRecords = recoveryCompletions.map((item) => ({ ...item, historyKind: 'mobility-routine' }))
  return (
    <>
      {visibleKinds.includes('check-in') && <div className="history-subsection">
        <p className="eyebrow">Check-ins</p>
        {checkIns.length === 0 ? (
          <p>No check-ins this week.</p>
        ) : (
          checkIns.map((item) => (
            <HistoryRow
              className="history-row"
              entry={item.entry}
              key={`check-${item.entry.id ?? item.entry.date}-${item.entry.createdAt ?? item.entry.note}`}
              kind="check-in"
              onDeleteEntry={onDeleteEntry}
              onSelectEntry={onSelectEntry}
            >
              <div
                className={`score-ring history-score-ring ${getReadinessBand(item.entry.score)}`}
                style={{ '--score': `${item.entry.score}%` }}
              >
                <span>{shortScore(item.entry)}</span>
              </div>
              <div>
                <p className="eyebrow">{formatHistoryDate(item.entry)}</p>
                <strong>{item.entry.eventTitle ?? item.entry.session}</strong>
                {isOldScore(item.entry) && <p className="eyebrow">Old score</p>}
              </div>
            </HistoryRow>
          ))
        )}
      </div>}

      {visibleKinds.includes('checkout') && <div className="history-subsection">
        <p className="eyebrow">Checkouts</p>
        {checkouts.length === 0 ? (
          <p>No checkouts this week.</p>
        ) : (
          checkouts.map((item) => (
            <HistoryRow
              className="history-row checkout-history-row"
              entry={item.entry}
              key={`checkout-${item.entry.id}`}
              kind="checkout"
              onDeleteEntry={onDeleteEntry}
              onSelectEntry={onSelectEntry}
            >
              <span className="history-record-kind">Checkout</span>
              <div>
                <p className="eyebrow">{formatCheckoutDate(item.entry)}</p>
                <strong>{item.entry.title}</strong>
                <small>{item.entry.actualMinutes} min · {item.entry.participation ?? item.entry.completionLevel}</small>
              </div>
            </HistoryRow>
          ))
        )}
      </div>}

      {visibleKinds.includes('recovery-plan') && <div className="history-subsection">
        <p className="eyebrow">Recovery Plans</p>
        {recoveryPlans.length === 0 ? <p>No Recovery Plans this week.</p> : recoveryPlans.map((item) => {
          const plan = item.entry.plan ?? {}
          const priorities = getRecoveryPriorities(plan)
          const eventTitle = item.entry.contextSnapshot?.event?.title ?? item.entry.contextSnapshot?.checkout?.title ?? 'Post-event recovery'
          return <HistoryRow className="history-row recovery-plan-history-row" entry={item.entry} key={`recovery-plan-${item.entry.id}`} kind="recovery-plan" onDeleteEntry={onDeleteEntry} onSelectEntry={onSelectEntry}><span className="history-record-kind recovery-plan-record-kind">Recovery Plan</span><div><p className="eyebrow">{format(parseISO(item.entry.generatedAt ?? item.entry.refreshedAt), 'MMM d, yyyy · h:mm a')}</p><strong>{eventTitle}</strong><small>{priorities.length} priorit{priorities.length === 1 ? 'y' : 'ies'}{priorities[0] ? ` · ${priorities[0]}` : ''}</small></div></HistoryRow>
        })}
      </div>}

      {visibleKinds.includes('mobility-routine') && <div className="history-subsection">
        <p className="eyebrow">Mobility Routines</p>
        {recoveryRecords.length === 0 ? (
          <p>No Mobility Routines this week.</p>
        ) : (
          recoveryRecords.map((item) => {
            const isCompletion = true
            const plan = { routine: item.entry.details?.routineSnapshot ?? item.entry.details?.plan?.routine ?? {} }
            const exerciseCount = plan?.routine?.exercises?.length ?? item.entry.details?.exerciseCount ?? 0
            const savedAt = isCompletion ? item.entry.completedAt : item.entry.createdAt

            return <HistoryRow className="history-row mobility-history-row" entry={item.entry} key={`${item.historyKind}-${item.entry.id}`} kind="mobility-routine" onDeleteEntry={onDeleteEntry} onSelectEntry={onSelectEntry}>
              <span className="history-record-kind mobility-record-kind">Mobility Routine</span>
              <div>
                <p className="eyebrow">{savedAt ? format(parseISO(savedAt), 'MMM d, yyyy · h:mm a') : formatCheckoutDate(item.entry)}</p>
                <strong>{plan?.routine?.routineName ?? plan?.routine?.title ?? 'Mobility routine'}</strong>
                <small>{Math.max(1, Math.round(Number(item.entry.plannedDurationSeconds ?? plan?.routine?.estimatedDurationSeconds ?? 0) / 60))} min · {exerciseCount} exercise{exerciseCount === 1 ? '' : 's'} · {Math.round(item.entry.completionPercentage ?? 0)}% completed</small>
              </div>
            </HistoryRow>
          })
        )}
      </div>}
    </>
  )
}

function HistoryRow({ children, className, entry, kind, onDeleteEntry, onSelectEntry }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const detailEntry = kind === 'check-in' ? entry : { ...entry, historyKind: kind }

  function openDetails() {
    setIsMenuOpen(false)
    onSelectEntry(detailEntry)
  }

  async function deleteEntry() {
    if (!onDeleteEntry || isDeleting) return
    setDeleteError('')
    setIsDeleting(true)
    try {
      await onDeleteEntry(entry, kind)
      setIsMenuOpen(false)
    } catch {
      setIsDeleting(false)
      setDeleteError('This record could not be deleted right now. Check your connection and try again.')
    }
  }

  return (
    <article className={`${className} history-row-with-menu${isMenuOpen ? ' history-row-menu-open' : ''}`}>
      <button className="history-row-main" onClick={openDetails} type="button">
        {children}
      </button>
      <div className="history-quick-actions">
        <Menu className="history-overlay-menu" label="History item actions" onOpenChange={setIsMenuOpen} open={isMenuOpen} placement="bottom-end" trigger={<button aria-label="History item actions" className="history-more-button app-icon-button" type="button"><AppIcon name="more" size={20} /></button>}>
          <p className="overlay-menu-label">Record options</p>
          <button onClick={openDetails} role="menuitem" type="button">
            <span className="overlay-menu-icon"><AppIcon name="report" size={18} /></span>
            <span><strong>View details</strong><small>Open inputs and recommendation</small></span>
            <AppIcon name="arrow" size={16} />
          </button>
          {onDeleteEntry && <button className="history-delete-action overlay-menu-danger" disabled={isDeleting} onClick={deleteEntry} role="menuitem" type="button">
            <span className="overlay-menu-icon"><AppIcon name="close" size={18} /></span>
            <span><strong>{isDeleting ? 'Deleting…' : 'Delete record'}</strong><small>Remove this entry permanently</small></span>
          </button>}
          {deleteError && <p className="form-error" role="alert">{deleteError}</p>}
        </Menu>
      </div>
    </article>
  )
}
