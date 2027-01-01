import { getEventDetails } from '../../domain/events/eventDetails'
import { eventTitle, theEvent, whenIs } from '../../domain/voice/words'
import { beforeQuestions, getCheckInMissing, getSleepAlreadyLogged } from '../../domain/wellness/questions'
import { parseEventDateTime } from '../../utils/events'
import { PainQuestion } from '../body/PainQuestion'
import { Questions } from '../ui/Questions'
import { SubmitBar } from '../ui/SubmitBar'
import { PlanSummary } from './PlanSummary'

export function CheckInView({ checkIn, history, isSavedToday, isSaving, nextEvent, savedEntry, selectedEvent, onEditToday, onSave, onUpdate }) {
  if (isSaving) {
    return (
      <div className="checkin-saving-state" role="status">
        <span aria-hidden="true" className="checkin-saving-spinner" />
        <h1>Got it.</h1>
      </div>
    )
  }

  const describe = (event) => `${eventTitle(event)} is ${whenIs(parseEventDateTime(event), new Date())}.`

  if (!selectedEvent) {
    return (
      <div className="checkin-page">
        <header><h1>Nothing to check in for right now</h1><p>{nextEvent ? `${describe(nextEvent)} You can check in any time that day.` : 'Add your next practice or game and you can check in that day.'}</p></header>
      </div>
    )
  }

  const details = getEventDetails(selectedEvent)
  const about = [`Today ${whenIs(parseEventDateTime(selectedEvent), new Date())}`, details].filter(Boolean).join(' · ')

  if (isSavedToday) {
    return (
      <div className="checkin-page">
        <header><h1>{eventTitle(selectedEvent)}</h1><p>{about}</p></header>
        {savedEntry?.recommendation && <PlanSummary plan={savedEntry.recommendation} />}
        <button className="secondary-button" onClick={onEditToday} type="button">Feeling different? Update it</button>
      </div>
    )
  }

  // One night's sleep covers every event that day.
  const sleptAlready = getSleepAlreadyLogged(history, selectedEvent).sleep != null
  const missing = getCheckInMissing(checkIn)

  return (
    <form className="checkin-page" onSubmit={(event) => { event.preventDefault(); onSave() }}>
      <header><h1>How do you feel before {theEvent(selectedEvent)}?</h1><p>{about}</p></header>
      <Questions answers={checkIn} onAnswer={onUpdate} questions={beforeQuestions.filter(({ field }) => field !== 'sleep' || !sleptAlready)} />
      <PainQuestion concern={checkIn.painConcern} details={checkIn.painDetails} onChange={(changes) => Object.entries(changes).forEach(([field, value]) => onUpdate(field, value))} value={checkIn.painMap} />
      <SubmitBar label="See my plan" missing={missing} />
    </form>
  )
}
