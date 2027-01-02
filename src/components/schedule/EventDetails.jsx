import { useState } from 'react'
import { cancelReasons, getCanceledNote, getEventDetails } from '../../domain/events/eventDetails'
import { eventTitle, eventWord, joinWords } from '../../domain/voice/words'
import { isCanceled } from '../../utils/events'
import { Chips } from '../ui/Chips'
import { EventReadiness } from './EventCard'
import { EventMap } from './EventMap'
import { OpenInMaps } from './OpenInMaps'
import { formatDisplayDate, formatTimeLabel } from './scheduleHelpers'

// One event, with everything entered about it and everything you can do with it.
export function EventDetails({ checkout, event, isSaving, laterToday = [], onCancel, onDelete, onEdit, onRestore, readiness, unitSystem }) {
  const [asking, setAsking] = useState('')
  const [reason, setReason] = useState('called_off')
  const [also, setAlso] = useState('keep')
  const canceled = isCanceled(event)
  const word = eventWord(event)

  if (asking) {
    const isCancel = asking === 'cancel'
    const askAlso = isCancel && ['sick', 'hurt'].includes(reason) && laterToday.length > 0
    return (
      <div className="event-ask">
        <p>{isCancel ? `This ${word} stays on your schedule, crossed out. You can put it back.` : `This removes the ${word} and anything you logged for it. It can’t be undone.`}</p>
        {isCancel && <Chips label="Why?" onChange={(value) => setReason(value || 'other')} options={cancelReasons} value={reason} />}
        {askAlso && <Chips label={`${joinWords(laterToday.map((item) => `${eventTitle(item)} at ${formatTimeLabel(item.time)}`))} ${laterToday.length > 1 ? 'are' : 'is'} still on that day`} onChange={(value) => setAlso(value || 'keep')} options={[{ label: laterToday.length > 1 ? 'Keep them' : 'Keep it', value: 'keep' }, { label: 'Cancel too', value: 'cancel' }]} value={also} />}
        <div className="event-ask-actions">
          <button className="secondary-button" disabled={isSaving} onClick={() => setAsking('')} type="button">Go back</button>
          <button className={isCancel ? 'primary-button' : 'remove-button'} disabled={isSaving} onClick={async () => { await (isCancel ? onCancel(reason, askAlso && also === 'cancel' ? laterToday.map((item) => item.id) : []) : onDelete()); setAsking('') }} type="button">{isCancel ? 'Cancel event' : 'Delete'}</button>
        </div>
      </div>
    )
  }

  const rows = [
    ['When', `${formatDisplayDate(event.date)}${event.time ? `, ${formatTimeLabel(event.time)}` : ''}${event.expectedDuration ? ` · ${event.expectedDuration} min` : ''}`],
    ['Details', getEventDetails({ ...event, location: '' }, unitSystem)],
    ['Where', event.location && (
      <div className="event-where" key="where">
        <span>{event.location}</span>
        {event.locationAt && <EventMap at={event.locationAt} key={event.locationAt.join()} />}
        <OpenInMaps at={event.locationAt} key={event.location} location={event.location} />
      </div>
    )],
    ['How it went', checkout && [checkout.actualMinutes && `${checkout.actualMinutes} min`, checkout.difficulty && `effort ${checkout.difficulty} out of 10`].filter(Boolean).join(', ')],
    ['Notes', event.note],
  ].filter(([, value]) => value)

  return (
    <div className="event-details">
      {canceled ? <p className="event-canceled-note">{getCanceledNote(event)}</p> : <EventReadiness readiness={readiness} />}
      <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="event-details-actions">
        {canceled
          ? <button className="primary-button" disabled={isSaving} onClick={onRestore} type="button">Put it back</button>
          : <button className="primary-button" onClick={onEdit} type="button">Edit</button>}
        {!canceled && !checkout && <button className="secondary-button" onClick={() => setAsking('cancel')} type="button">Cancel event</button>}
        <button className="remove-button" onClick={() => setAsking('delete')} type="button">Delete</button>
      </div>
    </div>
  )
}
