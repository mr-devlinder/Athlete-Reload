import { addMonths, format, parseISO, startOfMonth, subMonths } from 'date-fns'
import { useMemo, useState } from 'react'
import { compareEventsChronologically, getEventColorStyle } from '../../domain/events/eventSemantics'
import { isCanceled } from '../../utils/events'
import { AppIcon } from '../ui/AppIcon'
import { eventName, formatDisplayDate, getCalendarDays, isTournamentDate, todayIso, weekDays } from './scheduleHelpers'

// The whole month on every screen. A phone shows a dot for each event and lists the chosen day below.
export function MonthCalendar({ children, onOpenTournament, onSelect, schedule, selectedDate, tournaments }) {
  const [month, setMonth] = useState(() => startOfMonth(parseISO(selectedDate)))
  const days = useMemo(() => getCalendarDays(month), [month])

  function choose(iso) {
    onSelect(iso)
    setMonth(startOfMonth(parseISO(iso)))
  }

  return (
    <div className="calendar-shell">
      <section aria-label={format(month, 'MMMM yyyy')} className="month-calendar">
        <header className="month-header">
          <h2>{format(month, 'MMMM yyyy')}</h2>
          <button aria-label="Previous month" onClick={() => setMonth(subMonths(month, 1))} type="button"><AppIcon name="back" size={20} /></button>
          <button onClick={() => choose(todayIso)} type="button">Today</button>
          <button aria-label="Next month" className="next" onClick={() => setMonth(addMonths(month, 1))} type="button"><AppIcon name="back" size={20} /></button>
        </header>
        <div className="weekday-row">{weekDays.map((day) => <span key={day}>{day}</span>)}</div>
        <div className="month-grid">
          {days.map((day) => {
            const events = schedule.filter((event) => event.date === day.iso).sort(compareEventsChronologically)
            const dayTournaments = tournaments.filter((tournament) => isTournamentDate(tournament, day.iso))
            const shown = events.slice(0, Math.max(1, 3 - dayTournaments.length))
            return (
              <div className={`calendar-day${day.inMonth ? '' : ' muted'}${selectedDate === day.iso ? ' selected' : ''}${day.iso === todayIso ? ' today' : ''}`} key={day.iso}>
                <button aria-label={`${formatDisplayDate(day.iso)}, ${events.length} ${events.length === 1 ? 'event' : 'events'}`} aria-pressed={selectedDate === day.iso} className="calendar-day-hit" onClick={() => choose(day.iso)} type="button" />
                <span>{day.dayNumber}</span>
                <div className="day-events">
                  {dayTournaments.map((tournament) => <button className="tournament-calendar-chip" key={tournament.id} onClick={() => onOpenTournament(tournament)} type="button">{tournament.name}</button>)}
                  {shown.map((event) => <small className={`semantic-event${isCanceled(event) ? ' canceled' : ''}`} key={event.id} style={getEventColorStyle(event)}>{eventName(event)}</small>)}
                  {events.length > shown.length && <small className="more">+{events.length - shown.length}</small>}
                </div>
              </div>
            )
          })}
        </div>
      </section>
      <aside className="day-detail">{children}</aside>
    </div>
  )
}
