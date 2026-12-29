import { useState } from 'react'
import { SectionHeading } from '../ui/SectionHeading'

export function AssociationsModal({ associations, onAdd, onClose, onRemove, onRename }) {
  const [draftName, setDraftName] = useState('')

  async function addDraft() {
    await onAdd(draftName)
    setDraftName('')
  }

  return (
    <div className="modal-backdrop">
      <section className="event-modal glass-panel" role="dialog" aria-modal="true">
        <div className="schedule-header">
          <SectionHeading eyebrow="Associations" title="Teams and training groups." />
          <button className="ghost-close" onClick={onClose} type="button">
            Close
          </button>
        </div>

        <div className="association-list">
          {associations.length === 0 ? (
            <p>No custom associations yet. Add your team, school, or club.</p>
          ) : (
            associations.map((association) => (
              <div className="association-row" key={association.id}>
                <input
                  aria-label={`${association.name} association name`}
                  value={association.name}
                  onChange={(event) => onRename(association.id, event.target.value)}
                />
                <button
                  className="remove-button compact-action"
                  onClick={() => onRemove(association.id)}
                  type="button"
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>

        <div className="association-add">
          <input
            aria-label="New association name"
            placeholder="Add association"
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
          />
          <button className="secondary-button compact-action" onClick={addDraft} type="button">
            Add
          </button>
        </div>
      </section>
    </div>
  )
}
