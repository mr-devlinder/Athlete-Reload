import { useState } from 'react'
import { PainShareModal } from './PainShareModal'

export function PainIssues({ issues, reportGroups, onSaveIssue, onShareIssue }) {
  const [shareTarget, setShareTarget] = useState(null)

  return (
    <div className="card pain-issues-panel">
      <h2 className="section-title">Pain and injuries</h2>
      {reportGroups.length === 0 ? (
        <p className="empty-note">Nothing is hurting right now. Pain you log at a check-in or checkout shows up here.</p>
      ) : (
        <div className="pain-issue-list">
          {reportGroups.map((summary) => {
            const issue = issues.find((item) => item.bodyPart === summary.bodyPart && item.side === summary.side)
            const draft = issue ?? {
              bodyPart: summary.bodyPart,
              firstReportedDate: summary.firstReportedDate,
              side: summary.side,
              status: 'active',
            }

            return (
              <article className="pain-issue-row" key={summary.key}>
                <div>
                  <strong>{summary.label}</strong>
                  <p>Now {summary.currentSeverity}/10 · Peak {summary.peakSeverity}/10 · First reported {summary.firstReportedDate}</p>
                  {summary.trigger && <small>Trigger: {summary.trigger}</small>}
                </div>
                <div className="pain-issue-controls">
                  <select value={draft.status} onChange={(event) => onSaveIssue?.({ ...draft, status: event.target.value })}>
                    <option value="active">Active</option>
                    <option value="improving">Improving</option>
                    <option value="recurring">Recurring</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  {!issue && <button className="secondary-button compact-action" onClick={() => onSaveIssue?.(draft)} type="button">Track</button>}
                </div>
                {issue && <PainIssueNotes issue={issue} onSave={onSaveIssue} />}
                <button className="text-button pain-share-button" onClick={() => setShareTarget({ issue, summary })} type="button">Share report</button>
              </article>
            )
          })}
        </div>
      )}
      {shareTarget && <PainShareModal issue={shareTarget.issue} summary={shareTarget.summary} onClose={() => setShareTarget(null)} onConfirm={onShareIssue} />}
    </div>
  )
}

function PainIssueNotes({ issue, onSave }) {
  const [isOpen, setIsOpen] = useState(false)
  const [draft, setDraft] = useState(issue)

  function saveNotes() {
    onSave?.({ ...draft, id: issue.id })
    setIsOpen(false)
  }

  return (
    <div className="pain-issue-notes">
      <button className="text-button" onClick={() => setIsOpen((current) => !current)} type="button">{isOpen ? 'Hide notes' : 'Add notes'}</button>
      {isOpen && (
        <div>
          <label>Athlete notes<textarea value={draft.athleteNotes ?? ''} onChange={(event) => setDraft((current) => ({ ...current, athleteNotes: event.target.value }))} /></label>
          <label>Functional limitation<textarea value={draft.functionalLimitation ?? ''} onChange={(event) => setDraft((current) => ({ ...current, functionalLimitation: event.target.value }))} placeholder="Example: changes running, jumping, lifting, or daily movement" /></label>
          <label>Activity relationship<textarea value={draft.activityRelationship ?? ''} onChange={(event) => setDraft((current) => ({ ...current, activityRelationship: event.target.value }))} placeholder="When it appears or which activity changes it" /></label>
          <label>Severity trend<select value={draft.severityTrend ?? 'unknown'} onChange={(event) => setDraft((current) => ({ ...current, severityTrend: event.target.value }))}><option value="unknown">Not enough information</option><option value="improving">Improving</option><option value="stable">Stable</option><option value="worsening">Worsening</option></select></label>
          <label>Trainer notes<textarea value={draft.trainerNotes ?? ''} onChange={(event) => setDraft((current) => ({ ...current, trainerNotes: event.target.value }))} /></label>
          <label>Clinician notes<textarea value={draft.clinicianNotes ?? ''} onChange={(event) => setDraft((current) => ({ ...current, clinicianNotes: event.target.value }))} /></label>
          <button className="secondary-button compact-action" onClick={saveNotes} type="button">Save notes</button>
        </div>
      )}
    </div>
  )
}
