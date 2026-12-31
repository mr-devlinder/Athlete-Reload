import { addWeeks, eachDayOfInterval, endOfWeek, format, parseISO, startOfWeek, subWeeks } from 'date-fns'
import { useMemo } from 'react'
import { compareEventsChronologically, getEventColorStyle } from '../../domain/events/eventSemantics'
import { getCanceledNote, getEventDetails } from '../../domain/events/eventDetails'
import { isCanceled } from '../../utils/events'
import { AppIcon } from '../ui/AppIcon'
import { EventReadiness } from './EventCard'
import { eventName, eventTime, todayIso, toIsoDate } from './scheduleHelpers'

export function WeekPlanner({ children, eventChain, onAdd, onOpen, onSelect, schedule, selectedDate, unitSystem }) {
  const days = useMemo(() => eachDayOfInterval({
    start: startOfWeek(parseISO(selectedDate), { weekStartsOn: 0 }),
    end: endOfWeek(parseISO(selectedDate), { weekStartsOn: 0 }),
  }), [selectedDate])

  return (
    <section className="schedule-week-reference">
      <header className="schedule-week-reference__header month-header">
        <h2>{format(days[0], 'MMM d')} – {format(days.at(-1), 'MMM d')}</h2>
        <button aria-label="Previous week" onClick={() => onSelect(toIsoDate(subWeeks(parseISO(selectedDate), 1)))} type="button"><AppIcon name="back" size={20} /></button>
        <button onClick={() => onSelect(todayIso)} type="button">Today</button>
        <button aria-label="Next week" className="next" onClick={() => onSelect(toIsoDate(addWeeks(parseISO(selectedDate), 1)))} type="button"><AppIcon name="back" size={20} /></button>
      </header>
      <div className="schedule-week-reference__layout">
        <div aria-label="This week" className="schedule-week-agenda">
          {days.map((day) => {
            const iso = toIsoDate(day)
            const events = schedule.filter((event) => event.date === iso).sort(compareEventsChronologically)
            return (
              <article className={selectedDate === iso ? 'selected' : ''} key={iso}>
                <button aria-pressed={selectedDate === iso} className="schedule-week-date" onClick={() => onSelect(iso)} type="button"><span>{format(day, 'EEE')}</span><strong>{format(day, 'd')}</strong></button>
                <div className="schedule-week-events">
                  {events.map((event) => (
                    <button className={isCanceled(event) ? 'canceled' : ''} key={event.id} onClick={() => { onSelect(iso); onOpen(event) }} style={getEventColorStyle(event)} type="button">
                      <span>{eventTime(event)}</span>
                      <strong>{eventName(event)}</strong>
                      <small>{getCanceledNote(event) || getEventDetails(event, unitSystem)}</small>
                      {!isCanceled(event) && <EventReadiness readiness={eventChain.get(event.id)} />}
                    </button>
                  ))}
                </div>
                <button aria-label={`Add event on ${format(day, 'MMMM d')}`} className="schedule-week-add" onClick={() => onAdd(iso)} type="button"><AppIcon name="plus" size={17} /></button>
              </article>
            )
          })}
        </div>
        <aside className="schedule-week-detail">{children}</aside>
      </div>
    </section>
  )
}
