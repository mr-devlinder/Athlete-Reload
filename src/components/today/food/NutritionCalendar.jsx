import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import { useMemo, useState } from 'react'
import { AppIcon } from '../../ui/AppIcon'

export function NutritionCalendar({ onClose, onSelect, selectedDate, today }) {
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(parseISO(selectedDate)))
  const days = useMemo(() => {
    const monthStart = startOfMonth(visibleMonth)
    return eachDayOfInterval({
      start: startOfWeek(monthStart),
      end: endOfWeek(endOfMonth(monthStart)),
    })
  }, [visibleMonth])

  function selectDate(date) {
    onSelect(format(date, 'yyyy-MM-dd'))
    onClose()
  }

  return (
    <div className="nutrition-date-popover">
      <div className="nutrition-calendar-header">
        <button aria-label="Previous month" className="nutrition-calendar-arrow previous" onClick={() => setVisibleMonth((month) => subMonths(month, 1))} type="button"><AppIcon name="chevron" size={18} /></button>
        <strong>{format(visibleMonth, 'MMMM yyyy')}</strong>
        <button aria-label="Next month" className="nutrition-calendar-arrow next" onClick={() => setVisibleMonth((month) => addMonths(month, 1))} type="button"><AppIcon name="chevron" size={18} /></button>
      </div>
      <div aria-hidden="true" className="nutrition-calendar-weekdays">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span key={day}>{day}</span>)}</div>
      <div className="nutrition-calendar-grid">
        {days.map((day) => {
          const isoDate = format(day, 'yyyy-MM-dd')
          return <button aria-current={isoDate === today ? 'date' : undefined} aria-label={format(day, 'EEEE, MMMM d, yyyy')} aria-pressed={isoDate === selectedDate} className={isSameMonth(day, visibleMonth) ? '' : 'outside-month'} key={isoDate} onClick={() => selectDate(day)} type="button">{format(day, 'd')}</button>
        })}
      </div>
      <button className="nutrition-calendar-today" onClick={() => selectDate(parseISO(today))} type="button">Today</button>
    </div>
  )
}
