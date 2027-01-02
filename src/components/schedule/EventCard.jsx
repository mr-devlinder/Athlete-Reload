import { format, parseISO } from 'date-fns'
import { readinessLine } from '../../app/helpers/chain'
import { getEventColorStyle, getEventSemanticType } from '../../domain/events/eventSemantics'
import { getCanceledNote, getEventDetails } from '../../domain/events/eventDetails'
import { isCanceled } from '../../utils/events'
import { eventPicture } from '../../lib/eventPicture'
import { AppIcon } from '../ui/AppIcon'
import { eventName, eventTime } from './scheduleHelpers'

const typeIcons = { Lift: 'lift', Ride: 'ride', Run: 'run', Workout: 'warmup' }
const kindIcons = { competition: 'trophy', recovery: 'recovery', team_training: 'team' }

export function EventCard({ checkIn, checkout, event, onOpen, readiness, showDate = true, unitSystem }) {
  const canceled = isCanceled(event)
  const details = getEventDetails(event, unitSystem)
  const note = canceled ? getCanceledNote(event) : checkout ? 'Done' : checkIn ? 'Checked in' : ''
  const kind = getEventSemanticType(event)
  const isGame = kind === 'competition' && !canceled
  return (
    <button className={`event-row${canceled ? ' canceled' : ''}${isGame ? ' game' : ''}`} onClick={() => onOpen(event)} style={{ ...getEventColorStyle(event), ...(isGame && { '--picture': `url("${eventPicture(event)}")` }) }} type="button">
      <time dateTime={`${event.date}${event.time ? `T${event.time}` : ''}`}>
        {showDate && <><small>{format(parseISO(event.date), 'EEE')}</small><b>{format(parseISO(event.date), 'd')}</b></>}
        <span>{eventTime(event)}</span>
      </time>
      <span className="event-row-body">
        <strong><span className="event-icon"><AppIcon name={typeIcons[event.type] ?? kindIcons[kind] ?? 'pulse'} size={17} /></span>{eventName(event)}</strong>
        {details && <span>{details}</span>}
        {!canceled && <EventReadiness readiness={readiness} />}
        {note && <em>{note}</em>}
      </span>
      <AppIcon name="arrow" size={18} />
    </button>
  )
}

export function EventReadiness({ readiness }) {
  const line = readinessLine(readiness)
  if (!line && !readiness?.turnaround) return null
  return <span className="event-readiness">
    {line && <b className={readiness.plan.tone}>{line}</b>}
    {readiness.turnaround && <span>{readiness.turnaround}</span>}
  </span>
}
