import { useEffect, useState } from 'react'
import { getSportEventTypes, getSportSurfaces, getSportWorkloadFields } from '../../data/sportProfiles'
import { getEventFormSchema } from '../../domain/events/eventFormSchema'
import { searchLocations } from '../../lib/weather'
import { isAllDayEvent, isOtherActivityEvent, isRestDayEvent } from '../../utils/events'
import { getWorkloadFieldDisplay, workloadInputToCanonical } from '../../utils/units'
import { Select } from '../ui/FormControls'
import { ComboboxPopover } from '../ui/overlays/OverlayPrimitives'
import { importanceFromAvailability, intensityFromLoad, loadFromIntensity, repeatOptions } from './scheduleHelpers'
import { TimePicker } from './TimePicker'

export function EventModal({ associations, athleteProfile, draftEvent, error, isOnboardingEventCreation, isSaving, mode, onDelete, onDuplicate, onSave, onUpdate }) {
  const [cityQuery, setCityQuery] = useState(draftEvent.location ?? '')
  const [cityResults, setCityResults] = useState([])
  const [isCityMenuOpen, setIsCityMenuOpen] = useState(false)
  const [citySearchError, setCitySearchError] = useState('')
  const [isCitySearching, setIsCitySearching] = useState(false)
  const [positionOverride, setPositionOverride] = useState(() => Boolean(draftEvent.positionOrEvent && draftEvent.positionOrEvent !== athleteProfile?.position))

  useEffect(() => {
    const controller = new AbortController()
    const query = cityQuery.trim()

    if (!query || query === draftEvent.location) {
      setCityResults([])
      setIsCitySearching(false)
      return () => controller.abort()
    }

    setIsCitySearching(true)
    async function runSearch() {
      try {
        const results = await searchLocations(query, { signal: controller.signal })
        setCityResults(results)
        setCitySearchError(results.length === 0 ? 'No matching locations found.' : '')
      } catch (error) {
        if (error.name === 'AbortError') return
        setCityResults([])
        console.error(error)
        setCitySearchError('Location search is unavailable right now. You can still enter the location manually.')
      } finally {
        if (!controller.signal.aborted) setIsCitySearching(false)
      }
    }
    void runSearch()

    return () => controller.abort()
  }, [cityQuery, draftEvent.location])

  const cityIsValid = !cityQuery.trim() || cityQuery === draftEvent.location
  const eventTypes = getSportEventTypes(athleteProfile?.sport)
  const surfaces = getSportSurfaces(athleteProfile?.sport)
  const workloadFields = getSportWorkloadFields(athleteProfile?.sport, {
    phase: 'event',
    position: athleteProfile?.position,
    eventType: draftEvent.type,
  })
  const isAllDay = isAllDayEvent(draftEvent)
  const isRestDay = isRestDayEvent(draftEvent)
  const isOtherActivity = isOtherActivityEvent(draftEvent)
  const formSchema = getEventFormSchema(draftEvent, athleteProfile)
  const activitySurfaces = ['Trail', 'Road', 'Grass', 'Court', 'Water', 'Indoor', 'Outdoor', 'Other']
  const visibleSurfaces = isOtherActivity ? activitySurfaces : surfaces

  function updateCity(value) {
    setCityQuery(value)
    setCitySearchError('')
    setIsCityMenuOpen(true)
    onUpdate('location', '')
  }

  function chooseCity(city) {
    setCityQuery(city.label)
    setCityResults([])
    setCitySearchError('')
    setIsCityMenuOpen(false)
    onUpdate('location', city.label)
  }

  return (
    <div className={`event-modal event-form-modal${isOnboardingEventCreation ? ' onboarding-event-form' : ''}`}>
      <div className="event-form-scroll">
        <div className="modal-form">
          <div className="event-type-lead">
            <Select
              label="Event type"
              value={draftEvent.type}
              options={eventTypes.includes(draftEvent.type) ? eventTypes : [draftEvent.type, ...eventTypes]}
              onChange={(value) => onUpdate('type', value)}
            />
          </div>
          <label className="compact-field">
            Date
            <input
              type="date"
              value={draftEvent.date}
              onChange={(event) => onUpdate('date', event.target.value)}
            />
          </label>
          {isOtherActivity && (
            <label className="compact-field">
              Activity name
              <input required value={draftEvent.customActivityName ?? ''} onChange={(event) => onUpdate('customActivityName', event.target.value)} placeholder="Hike, bike ride, pickup game..." />
            </label>
          )}
          {formSchema.showSubtype && <Select label="Event subtype" value={draftEvent.eventSubtype ?? ''} options={draftEvent.eventSubtype && !formSchema.subtypeOptions.includes(draftEvent.eventSubtype) ? [draftEvent.eventSubtype, ...formSchema.subtypeOptions] : ['', ...formSchema.subtypeOptions]} onChange={(value) => onUpdate('eventSubtype', value)} />}
          {formSchema.showPosition && (!positionOverride && formSchema.profilePosition ? <div className="profile-derived-field"><span>Position</span><strong>{formSchema.profilePosition}</strong><button onClick={() => setPositionOverride(true)} type="button">Change for this event</button></div> : <label className="compact-field">Position or event<input value={draftEvent.positionOrEvent ?? formSchema.profilePosition} onChange={(event) => onUpdate('positionOrEvent', event.target.value)} placeholder="Optional event-specific role" /></label>)}
          {!isAllDay && <TimePicker value={draftEvent.time} onChange={(value) => onUpdate('time', value)} />}
          {!isAllDay && (
            <label className="compact-field">
              Expected duration (minutes)
              <input min="15" step="15" type="number" value={draftEvent.expectedDuration ?? 60} onChange={(event) => onUpdate('expectedDuration', event.target.value)} />
            </label>
          )}
          <label className="compact-field">
            Association
            <select
              value={draftEvent.association ?? 'Personal'}
              onChange={(event) => onUpdate('association', event.target.value)}
            >
              {isOtherActivity && <option value="None">None</option>}
              <option value="Personal">Personal</option>
              {associations.map((association) => (
                <option key={association.id} value={association.name}>
                  {association.name}
                </option>
              ))}
            </select>
          </label>
          {!isAllDay && <Select label="Event importance" value={draftEvent.importance ?? importanceFromAvailability(draftEvent.availability)} options={[{ label: 'Normal', value: 'normal' }, { label: 'Important', value: 'important' }, { label: 'Priority', value: 'priority' }]} onChange={(value) => onUpdate('importance', value)} />}
          {!isAllDay && formSchema.kind !== 'competition' && <Select label="Expected intensity" value={draftEvent.expectedIntensity ?? intensityFromLoad(draftEvent.load)} options={[{ label: 'Low', value: 'low' }, { label: 'Moderate', value: 'moderate' }, { label: 'High', value: 'high' }, { label: 'Maximal', value: 'maximal' }]} onChange={(value) => { onUpdate('expectedIntensity', value); onUpdate('load', loadFromIntensity(value)) }} />}
          {formSchema.showOpponent && (
            <>
              {formSchema.showVenue && <label className="compact-field">
                Opponent
                <input value={draftEvent.opponent ?? ''} onChange={(event) => onUpdate('opponent', event.target.value)} placeholder="Optional opponent" />
              </label>}
              <label className="compact-field">
                Home or away
                <select value={draftEvent.venue ?? ''} onChange={(event) => onUpdate('venue', event.target.value)}>
                  <option value="">Not set</option>
                  <option>Home</option>
                  <option>Away</option>
                  <option>Neutral</option>
                </select>
              </label>
            </>
          )}
          {formSchema.showSurface && <Select
            label={isOtherActivity ? 'Surface or environment' : formSchema.surfaceLabel}
            value={draftEvent.surface ?? visibleSurfaces[0]}
            options={visibleSurfaces.includes(draftEvent.surface) ? visibleSurfaces : [draftEvent.surface, ...visibleSurfaces].filter(Boolean)}
            onChange={(value) => onUpdate('surface', value)}
          />}
          {formSchema.showWorkload && !isOtherActivity && workloadFields.map((field) => (
            <SportWorkloadField
              field={field}
              key={field.key}
              unitSystem={athleteProfile?.unitSystem}
              value={draftEvent.sportWorkload?.[field.key] ?? ''}
              onChange={(value) => onUpdate('sportWorkload', { ...(draftEvent.sportWorkload ?? {}), [field.key]: value })}
            />
          ))}
          {!isAllDay && <div className="compact-field city-autocomplete">
            <span>City or location</span>
            <ComboboxPopover label="Location suggestions" onOpenChange={setIsCityMenuOpen} open={isCityMenuOpen && cityResults.length > 0} parentId="schedule-event-sheet" placement="bottom-start" trigger={<input aria-autocomplete="list" aria-invalid={!cityIsValid} autoComplete="off" value={cityQuery} onChange={(event) => updateCity(event.target.value)} onFocus={() => setIsCityMenuOpen(true)} />}>
              <div className="city-suggestions" role="listbox">
                {cityResults.map((city) => (
                  <button key={city.id} onMouseDown={(event) => event.preventDefault()} onClick={() => chooseCity(city)} role="option" type="button">
                    {city.label}
                  </button>
                ))}
              </div>
            </ComboboxPopover>
            {isCitySearching && <small className="city-search-status" role="status">Finding locations...</small>}
            {!cityIsValid && <small className="city-validation">Choose a city from the suggestions.</small>}
            {citySearchError && cityQuery.trim() && <small className="city-validation">{citySearchError}</small>}
          </div>}
          {mode === 'create' && (
            <>
              <Select
                label="Repeat"
                value={draftEvent.repeat}
                options={repeatOptions}
                onChange={(value) => onUpdate('repeat', value)}
              />
              {draftEvent.repeat !== 'Does not repeat' && (
                <label className="compact-field">
                  Number of events
                  <input
                    max="52"
                    min="1"
                    type="number"
                    value={draftEvent.repeatCount}
                    onChange={(event) => onUpdate('repeatCount', event.target.value)}
                  />
                </label>
              )}
            </>
          )}
          <label className="compact-field modal-notes">
            Notes
            <textarea
              value={draftEvent.note}
              onChange={(event) => onUpdate('note', event.target.value)}
              placeholder="Practice focus, location, or coach note"
            />
          </label>
        </div>

        {isAllDay && <p className="field-description">{isRestDay ? 'Rest Day' : 'Recovery Day'} is all day and will not request an event check-in or checkout. It provides schedule context but does not confirm recovery status.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <footer className="event-modal-actions">
        {mode === 'edit' && <button className="remove-button" disabled={isSaving} onClick={onDelete} type="button">Delete event</button>}
        {mode === 'edit' && <button className="secondary-button" disabled={isSaving} onClick={onDuplicate} type="button">Duplicate event</button>}
        <button className="primary-button" disabled={isSaving || (!isAllDay && (!cityIsValid || !draftEvent.time)) || (isOtherActivity && !draftEvent.customActivityName?.trim())} onClick={onSave} type="button">
          {isSaving ? 'Saving...' : mode === 'edit' ? 'Save changes' : 'Create event'}
        </button>
      </footer>
    </div>
  )
}

function SportWorkloadField({ field, onChange, unitSystem = 'imperial', value }) {
  const display = getWorkloadFieldDisplay(field, value, unitSystem)
  return (
    <label className="compact-field">
      {field.label}{display.label ? ` (${display.label})` : ''}
      {field.type === 'select' ? (
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">Not set</option>
          {field.options.map((option) => <option key={option}>{option}</option>)}
        </select>
      ) : (
        <input min="0" step={display.step} type="number" value={display.value} onChange={(event) => onChange(workloadInputToCanonical(field, event.target.value, unitSystem))} />
      )}
    </label>
  )
}

