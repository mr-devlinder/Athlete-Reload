import { useState } from 'react'
import { getAthleteSports, getEventSport, getEventTypes, getKinds, getSport, OTHER_ACTIVITY } from '../../data/sports'
import { isCompetition } from '../../utils/events'
import { getWorkloadFieldDisplay, workloadInputToCanonical } from '../../utils/units'
import { Chips } from '../ui/Chips'
import { Select } from '../ui/FormControls'
import { LocationField } from './LocationField'
import { intensityFromLoad, repeatOptions } from './scheduleHelpers'
import { TeamField } from './TeamField'
import { toTimeInputValue } from './timeValues'

const effortOptions = [{ label: 'Easy', value: 'low' }, { label: 'Moderate', value: 'moderate' }, { label: 'Hard', value: 'high' }, { label: 'All out', value: 'maximal' }]
const distanceField = { measurement: 'distance' }
const withCurrent = (options, value) => (value && !options.includes(value) ? [...options, value] : options)

export function EventForm({ athleteProfile, error, event, isSaving, mode, onDuplicate, onSave, onUpdate, schedule, teams }) {
  const sports = getAthleteSports(athleteProfile)
  const sportName = getEventSport(event, athleteProfile)
  const sport = getSport(sportName)
  const isOther = event.type === OTHER_ACTIVITY
  const competes = isCompetition(event)
  const kinds = getKinds(sportName, event.type)
  const distance = getWorkloadFieldDisplay(distanceField, event.sportWorkload?.plannedDistance, athleteProfile?.unitSystem)
  const [isMoreOpen, setIsMoreOpen] = useState(() => mode === 'edit' && Boolean(event.note || event.surface))

  return (
    <form className="event-form" onSubmit={(submit) => { submit.preventDefault(); onSave() }}>
      <div className="event-form-scroll">
        {sports.length > 1 && <Chips label="Sport" onChange={(value) => value && onUpdate('activityKey', value)} options={sports} value={sportName} />}
        <Chips label="What is it?" onChange={(value) => value && onUpdate('type', value)} options={withCurrent(getEventTypes(sportName), event.type)} value={event.type} />
        {isOther && <label className="compact-field">What are you doing?<input onChange={(change) => onUpdate('customActivityName', change.target.value)} placeholder="Hike, bike ride, pickup game" required value={event.customActivityName ?? ''} /></label>}
        {kinds.length > 0 && <Chips label="What kind?" onChange={(value) => onUpdate('eventSubtype', value)} options={withCurrent(kinds, event.eventSubtype)} value={event.eventSubtype} />}

        <div className="event-form-row">
          <label className="compact-field">Date<input onChange={(change) => onUpdate('date', change.target.value)} required type="date" value={event.date} /></label>
          <label className="compact-field">Time<input onChange={(change) => onUpdate('time', change.target.value)} required type="time" value={toTimeInputValue(event.time)} /></label>
          <label className="compact-field">Minutes<input inputMode="numeric" max="1440" min="5" onChange={(change) => onUpdate('expectedDuration', change.target.value)} required type="number" value={event.expectedDuration ?? ''} /></label>
        </div>

        {competes && sport.opponent && (
          <>
            <label className="compact-field">Opponent<input onChange={(change) => onUpdate('opponent', change.target.value)} value={event.opponent ?? ''} /></label>
            <Chips label="Home or away" onChange={(value) => onUpdate('venue', value)} options={['Home', 'Away', 'Neutral']} showLabel={false} value={event.venue} />
          </>
        )}

        <div className="event-form-row">
          <LocationField onChange={(value, at) => { onUpdate('location', value); onUpdate('locationAt', at) }} parentId="schedule-event-sheet" schedule={schedule} value={event.location} />
          <TeamField onChange={(value) => onUpdate('association', value)} teams={teams} value={event.association} />
          {sport.distance.includes(event.type) && (
            <label className="compact-field">Distance ({distance.label})
              <input min="0" onChange={(change) => onUpdate('sportWorkload', { ...event.sportWorkload, plannedDistance: workloadInputToCanonical(distanceField, change.target.value, athleteProfile?.unitSystem) })} step="any" type="number" value={distance.value} />
            </label>
          )}
        </div>

        <details className="event-form-more" onToggle={(toggle) => setIsMoreOpen(toggle.currentTarget.open)} open={isMoreOpen}>
          <summary>More details</summary>
          <div>
            {!competes && <Chips label="How hard will it be?" onChange={(value) => value && onUpdate('expectedIntensity', value)} options={effortOptions} value={event.expectedIntensity ?? intensityFromLoad(event.load)} />}
            {sport.surfaces.length > 0 && !isOther && event.type !== 'Lift' && <Chips label="Surface" onChange={(value) => onUpdate('surface', value)} options={withCurrent(sport.surfaces, event.surface)} value={event.surface} />}
            {mode === 'create' && (
              <div className="event-form-row">
                <Select label="Repeat" onChange={(value) => onUpdate('repeat', value)} options={repeatOptions} value={event.repeat} />
                {event.repeat !== 'Does not repeat' && <label className="compact-field">How many times<input max="52" min="1" onChange={(change) => onUpdate('repeatCount', change.target.value)} type="number" value={event.repeatCount} /></label>}
              </div>
            )}
            <label className="compact-field">Notes<textarea onChange={(change) => onUpdate('note', change.target.value)} rows={2} value={event.note ?? ''} /></label>
            {mode === 'edit' && <button className="text-button" disabled={isSaving} onClick={onDuplicate} type="button">Make a copy of this event</button>}
          </div>
        </details>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <footer className="event-form-actions">
        <button className="primary-button" disabled={isSaving || !event.time} type="submit">{isSaving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Add event'}</button>
      </footer>
    </form>
  )
}
