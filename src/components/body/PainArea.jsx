import { useState } from 'react'
import { getEventSemanticType } from '../../domain/events/eventSemantics'
import { daysBetween, describeSeverity, findPainIssue, painLevel, severityOf, shiftDay, toDay } from '../../domain/painTrail'
import { calendarWeekStart, formatShortDay } from '../../utils/calendarDate'
import { AppIcon } from '../ui/AppIcon'
import { PainShareModal } from './PainShareModal'
import { TrailKey } from './PainTrail'

const statuses = [['active', 'Active'], ['improving', 'Improving'], ['recurring', 'Recurring'], ['resolved', 'Resolved']]
const sources = { check_in: 'Check-in', checkout: 'After a session', manual: 'Logged by you', recovery_routine: 'During a routine' }
const notesFields = [
  ['athleteNotes', 'Your notes'],
  ['functionalLimitation', 'What it stops you doing'],
  ['activityRelationship', 'What brings it on'],
  ['trainerNotes', 'Trainer’s notes'],
  ['clinicianNotes', 'Doctor’s notes'],
]

// Everything known about one area.
export function PainArea({ issues, onBack, onLog, onRemoveLog, onSaveIssue, onShareIssue, schedule, today, trail, weekStartsOn }) {
  const [isSharing, setIsSharing] = useState(false)
  const [weeks, setWeeks] = useState(4)
  const [shown, setShown] = useState(5)
  const issue = findPainIssue(issues, trail)
  const draft = issue ?? { bodyPart: trail.bodyPart, firstReportedDate: trail.runStart, side: trail.side, status: 'active' }
  const firstDay = trail.reports.at(-1).date
  const thisWeek = toDay(calendarWeekStart(today, weekStartsOn))
  const start = shiftDay(thisWeek, -7 * (weeks - 1))
  const days = Array.from({ length: weeks * 7 }, (_, index) => shiftDay(start, index)).filter((day) => day <= today)
  const matchDays = new Set(schedule.filter((event) => getEventSemanticType(event) === 'competition').map((event) => event.date))
  const summary = { currentSeverity: trail.current, firstReportedDate: trail.runStart, label: trail.label, peakSeverity: trail.peak, trigger: trail.trigger }

  return (
    <div className="pain-area">
      <div className="pain-area-top">
        <button className="text-button" onClick={onBack} type="button"><AppIcon name="back" size={20} />Body</button>
        <button className="secondary-button compact-action" onClick={() => setIsSharing(true)} type="button"><AppIcon name="report" size={17} />Share report</button>
      </div>
      <div className="pain-area-title">
        <h1 className="page-title">{trail.label}</h1>
        <button className="primary-button compact-action" onClick={onLog} type="button"><AppIcon name="plus" size={18} />Log</button>
      </div>
      <p>{trail.hurtCount > 0 ? `Hurt on ${trail.hurtCount} of the last 14 days, first on ${formatShortDay(trail.runStart)}.` : `Last hurt on ${formatShortDay(trail.lastHurt)}.`}{trail.current > 0 ? ` Now ${trail.current}/10, worst ${trail.peak}/10.` : ' No pain at the last check.'}</p>
      {trail.ongoing && <p className="trail-ongoing">This has been going on for a while. Worth showing your trainer.</p>}

      <div className="pain-area-grid">
        <section aria-label={`${trail.label}, day by day`} className="card">
          <div className="trail-calendar">
            {days.slice(0, 7).map((day) => <b key={day}>{new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { weekday: 'narrow' })}</b>)}
            {days.map((day) => {
              const severity = trail.severityOn(day)
              return (
                <span aria-label={`${formatShortDay(day)}: ${describeSeverity(severity)}${matchDays.has(day) ? ', match' : ''}`} className={`trail-day${severity == null ? ' unlogged' : ''}${day === today ? ' today' : ''}`} data-level={painLevel(severity)} key={day} role="img">
                  {Number(day.slice(8))}{matchDays.has(day) && <i />}
                </span>
              )
            })}
          </div>
          <TrailKey><span><i className="match-dot" />Match</span></TrailKey>
          {daysBetween(firstDay, start) > 0 && <button className="text-button" onClick={() => setWeeks((count) => count + 4)} type="button">Show earlier</button>}
        </section>

        <div className="pain-area-side">
          <div aria-label="Status" className="segmented" role="group">
            {statuses.map(([value, label]) => <button aria-pressed={issue?.status === value} key={value} onClick={() => onSaveIssue({ ...draft, status: value })} type="button">{label}</button>)}
          </div>
          <ul className="pain-entries">
            {trail.reports.slice(0, shown).map((report) => (
              <li key={report.id ?? `${report.date}-${report.createdAt}`}>
                <time>{formatShortDay(report.date)}</time>
                <span>{sources[report.sourceType] ?? 'Logged'}{report.triggerMovement ? `, ${report.triggerMovement.toLowerCase()}` : ''}{report.notes && report.sourceType === 'manual' && <small>{report.notes}</small>}</span>
                <b>{severityOf(report)}/10</b>
                {report.sourceType === 'manual' && <button aria-label={`Delete ${formatShortDay(report.date)} entry`} onClick={() => onRemoveLog(report.id)} type="button"><AppIcon name="close" size={17} /></button>}
              </li>
            ))}
          </ul>
          {trail.reports.length > shown && <button className="text-button" onClick={() => setShown((count) => count + 20)} type="button">Show more</button>}
          <Notes draft={draft} key={issue?.id ?? 'new'} onSave={onSaveIssue} />
        </div>
      </div>
      {isSharing && <PainShareModal issue={issue} onClose={() => setIsSharing(false)} onConfirm={onShareIssue} summary={summary} />}
    </div>
  )
}

function Notes({ draft, onSave }) {
  const [values, setValues] = useState(draft)
  const [isOpen, setIsOpen] = useState(false)
  const change = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }))

  return (
    <details className="pain-notes" onToggle={(event) => setIsOpen(event.currentTarget.open)} open={isOpen}>
      <summary>Notes<AppIcon name="chevron" size={18} /></summary>
      <div>
        {notesFields.map(([field, label]) => <label key={field}>{label}<textarea onChange={change(field)} rows={2} value={values[field] ?? ''} /></label>)}
        <label>How it is going
          <select onChange={change('severityTrend')} value={values.severityTrend ?? 'unknown'}>
            <option value="unknown">Not sure yet</option><option value="improving">Improving</option><option value="stable">Stable</option><option value="worsening">Worsening</option>
          </select>
        </label>
        <button className="secondary-button compact-action" onClick={() => { onSave({ ...values, status: draft.status }); setIsOpen(false) }} type="button">Save notes</button>
      </div>
    </details>
  )
}
