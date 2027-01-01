import { useEffect, useMemo, useState } from 'react'
import { getAfterQuestion, getEventSport } from '../../data/sports'
import { getEventDetails } from '../../domain/events/eventDetails'
import { eventTitle, theEvent } from '../../domain/voice/words'
import { afterQuestions, fromCheckout, getCheckoutMissing, symptomOptions, toCheckout } from '../../domain/wellness/questions'
import { clearDraft, loadDraft, saveDraft } from '../../utils/draftStorage'
import { getWorkloadFieldDisplay, workloadInputToCanonical } from '../../utils/units'
import { PainQuestion } from '../body/PainQuestion'
import { Chips } from '../ui/Chips'
import { DialogShell } from '../ui/DialogShell'
import { Questions } from '../ui/Questions'
import { SubmitBar } from '../ui/SubmitBar'

export function CheckoutModal({ athleteProfile, checkout, event, preCheckIn, onClose, onSave }) {
  // Older drafts asked different questions, so they aren't picked back up.
  const draftId = useMemo(() => ({ accountId: 'active-session', feature: 'checkout-2', scope: event.id }), [event.id])
  const planned = Number(event.plannedMinutes ?? event.expectedDuration) || 0
  const [draft, setDraft] = useState(() => (checkout ? fromCheckout(checkout, event) : loadDraft(draftId) ?? startDraft(event, preCheckIn)))
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const update = (changes) => { setError(''); setDraft((current) => ({ ...current, ...changes })) }
  const answer = (field, value) => update({ [field]: value })
  const went = draft.amount && draft.amount !== 'none'

  useEffect(() => { if (!checkout) saveDraft(draftId, draft) }, [checkout, draft, draftId])

  async function save(submission) {
    submission.preventDefault()
    setIsSaving(true)
    try {
      await onSave(event, toCheckout(draft, event), checkout)
      clearDraft(draftId)
    } catch (problem) {
      console.error(problem)
      setError('That didn’t save. Your answers are still here, so check your connection and try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <DialogShell className="checkout-dialog" description={[eventTitle(event), getEventDetails(event)].filter(Boolean).join(' · ')} onClose={onClose} title={`How did ${theEvent(event)} go?`}>
      <form className="checkout-form" onSubmit={save}>
        <Chips label="How long did you go?" onChange={(value) => answer('amount', value)} options={[...(planned ? [{ label: `All ${planned} minutes`, value: 'all' }] : []), { label: planned ? 'Longer or shorter' : 'I’ll type it in', value: 'less' }, { label: 'I didn’t go', value: 'none' }]} value={draft.amount} />
        {draft.amount === 'less' && <NumberField label="Minutes" max="600" onChange={(value) => answer('minutes', value)} value={draft.minutes} />}
        {went && (
          <>
            <Questions answers={draft} onAnswer={answer} questions={[afterQuestions.effort]} />
            <SportQuestion event={event} onChange={(sportWorkload) => update({ sportWorkload })} profile={athleteProfile} workload={draft.sportWorkload} />
            <Questions answers={draft} onAnswer={answer} questions={afterQuestions.feel} />
            <PainQuestion concern={draft.painConcern} details={draft.painDetails} onChange={update} value={draft.painMap} />
            <SymptomQuestion onChange={(symptoms) => update({ symptoms })} value={draft.symptoms} />
          </>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <SubmitBar isSaving={isSaving} label="Save" missing={getCheckoutMissing(draft)} />
      </form>
    </DialogShell>
  )
}

// Pain from the check-in is a starting point, but they still say whether it hurts now.
function startDraft(event, preCheckIn) {
  return { amount: '', difficulty: null, minutes: '', painConcern: null, painDetails: preCheckIn?.painDetails ?? {}, painMap: preCheckIn?.painMap ?? {}, postFatigue: null, postSoreness: null, sportWorkload: event.sportWorkload ?? {}, symptoms: null }
}

function SportQuestion({ event, onChange, profile, workload = {} }) {
  const question = getAfterQuestion(getEventSport(event, profile), event)
  if (!question) return null
  const { key, label, measurement, options } = question
  const set = (value) => onChange({ ...workload, [key]: value })
  if (options) return <Chips label={label} onChange={set} options={options} value={workload[key]} />
  if (!measurement) return <NumberField label={label} max="300" onChange={set} optional value={workload[key] ?? ''} />
  return <DistanceField field={{ measurement }} label={label} onChange={set} unitSystem={profile?.unitSystem} value={workload[key] ?? workload.plannedDistance} />
}

// Keeps what was typed, since converting back and forth would change it mid-number.
function DistanceField({ field, label, onChange, unitSystem, value }) {
  const shown = getWorkloadFieldDisplay(field, value, unitSystem)
  const [text, setText] = useState(String(shown.value))
  return <NumberField label={`${label} (${shown.label})`} onChange={(next) => { setText(next); onChange(next === '' ? '' : workloadInputToCanonical(field, next, unitSystem)) }} optional step="any" value={text} />
}

function NumberField({ label, max, onChange, optional = false, step = '1', value }) {
  return <label className="number-question">{label}{optional && <small> (optional)</small>}<input inputMode={step === 'any' ? 'decimal' : 'numeric'} max={max} min="0" onChange={(event) => onChange(event.target.value)} step={step} type="number" value={value} /></label>
}

function SymptomQuestion({ onChange, value }) {
  const toggle = (symptom) => onChange((value ?? []).includes(symptom) ? value.filter((item) => item !== symptom) : [...(value ?? []), symptom])
  return (
    <fieldset className="chips">
      <legend>Did you notice any of these?</legend>
      <div>
        <button aria-pressed={value?.length === 0} onClick={() => onChange([])} type="button">None</button>
        {symptomOptions.map(([label, symptom]) => <button aria-pressed={Boolean(value?.includes(symptom))} key={symptom} onClick={() => toggle(symptom)} type="button">{label}</button>)}
      </div>
    </fieldset>
  )
}
