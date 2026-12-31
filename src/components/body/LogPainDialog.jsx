import { useState } from 'react'
import { bodyPainAreas } from '../../data/bodyPainMap'
import { hurtsWhenOptions, movementEffectOptions, onsetOptions, painTrendOptions } from '../../data/painOptions'
import { GET_HELP_MESSAGE, HEAD_MESSAGE } from '../../domain/readiness/readinessScore'
import { DialogShell } from '../ui/DialogShell'

const questions = [
  { field: 'hurtsWhen', label: 'When does it hurt?', options: hurtsWhenOptions },
  { field: 'movementEffect', label: 'Does it change how you move?', options: movementEffectOptions },
  { field: 'painTrend', label: 'Since last time', options: painTrendOptions },
  { field: 'onset', label: 'When did it start?', options: onsetOptions },
]

export function LogPainDialog({ areaId, onClose, onSave, severity: startSeverity }) {
  const [area, setArea] = useState(areaId ?? '')
  const [severity, setSeverity] = useState(startSeverity > 0 ? startSeverity : null)
  const [details, setDetails] = useState({})
  const [notes, setNotes] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const warning = !(severity > 0) ? '' : area === 'chest' || details.hurtsWhen === 'Breathing' ? GET_HELP_MESSAGE : area === 'head' ? HEAD_MESSAGE : ''

  async function save(event) {
    event.preventDefault()
    if (!area || severity == null || isSaving) return
    setIsSaving(true)
    const saved = await onSave({ areaId: area, details, notes: notes.trim(), severity })
    setIsSaving(false)
    if (saved) onClose()
  }

  return (
    <DialogShell className="log-pain-dialog" onClose={onClose} title="Log pain">
      <form className="log-pain" onSubmit={save}>
        <label>Where?
          <select onChange={(event) => setArea(event.target.value)} required value={area}>
            <option disabled value="">Choose an area</option>
            {bodyPainAreas.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <fieldset>
          <legend>How bad, right now?</legend>
          <div className="log-pain-scale">
            {Array.from({ length: 11 }, (_, value) => <button aria-pressed={severity === value} key={value} onClick={() => setSeverity(value)} type="button">{value}</button>)}
          </div>
          <p><span>No pain</span><span>Worst</span></p>
        </fieldset>
        {warning && <p className="log-pain-warning" role="alert">{warning}</p>}
        <details>
          <summary>Add details</summary>
          <div>
            {questions.map(({ field, label, options }) => (
              <label key={field}>{label}
                <select onChange={(event) => setDetails((current) => ({ ...current, [field]: event.target.value || undefined }))} value={details[field] ?? ''}>
                  <option value="">Not sure</option>
                  {options.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
            ))}
            <label>Notes<textarea onChange={(event) => setNotes(event.target.value)} rows={2} value={notes} /></label>
          </div>
        </details>
        <button className="primary-button" disabled={!area || severity == null || isSaving} type="submit">{isSaving ? 'Saving…' : 'Save'}</button>
      </form>
    </DialogShell>
  )
}
