import { addDays, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import { getEventDisplayName, isOtherActivityEvent } from '../../utils/events'
import { getTimeParts, toTimeInputValue } from './timeValues'

export const repeatOptions = ['Does not repeat', 'Daily', 'Weekly']

export const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const today = new Date()

export const todayIso = toIsoDate(today)

export const emptyEvent = {
  allDay: false,
  activityKind: 'training',
  association: 'Personal',
  availability: 'Required',
  date: todayIso,
  expectedDuration: 60,
  expectedIntensity: 'moderate',
  environment: 'Outdoor',
  eventSubtype: '',
  importance: 'normal',
  load: 'Medium',
  location: '',
  note: '',
  opponent: '',
  positionOrEvent: '',
  surface: 'Grass',
  time: '18:00',
  title: 'Team practice',
  venue: '',
  type: 'Team practice',
  customActivityName: '',
  repeat: 'Does not repeat',
  repeatCount: 4,
}

export function buildCalendarExport(schedule) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Athlete Reload//Schedule//EN', 'CALSCALE:GREGORIAN']

  for (const event of schedule) {
    const date = String(event.date ?? '').replaceAll('-', '')
    if (event.allDay) {
      const end = format(addDays(parseISO(event.date), 1), 'yyyyMMdd')
      const description = [event.association, event.availability, event.note].filter(Boolean).join(' | ').replaceAll('\n', ' ')
      lines.push('BEGIN:VEVENT', `UID:${event.id}@athlete-reload`, `DTSTART;VALUE=DATE:${date}`, `DTEND;VALUE=DATE:${end}`, `SUMMARY:${escapeIcs(getEventDisplayName(event))}`, `DESCRIPTION:${escapeIcs(description)}`, event.location ? `LOCATION:${escapeIcs(event.location)}` : '', 'END:VEVENT')
      continue
    }
    const time = getTimeParts(event.time)
    const hour = Number(time.hour) % 12 + (time.period === 'PM' ? 12 : 0)
    const start = `${date}T${String(hour).padStart(2, '0')}${time.minute}00`
    const duration = Math.max(15, Number(event.expectedDuration ?? event.plannedMinutes ?? 60))
    const endDate = new Date(`${event.date}T${String(hour).padStart(2, '0')}:${time.minute}:00`)
    endDate.setMinutes(endDate.getMinutes() + duration)
    const end = format(endDate, "yyyyMMdd'T'HHmmss")
    const description = [event.association, event.availability, event.note].filter(Boolean).join(' | ').replaceAll('\n', ' ')

    lines.push('BEGIN:VEVENT', `UID:${event.id}@athlete-reload`, `DTSTART:${start}`, `DTEND:${end}`, `SUMMARY:${escapeIcs(getEventDisplayName(event))}`, `DESCRIPTION:${escapeIcs(description)}`, event.location ? `LOCATION:${escapeIcs(event.location)}` : '', 'END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return lines.filter(Boolean).join('\r\n')
}

function escapeIcs(value) {
  return String(value ?? '').replaceAll('\\', '\\\\').replaceAll(';', '\\;').replaceAll(',', '\\,')
}

export function isTournamentDate(tournament, date) {
  return Boolean(tournament?.startDate && tournament?.endDate && date >= tournament.startDate && date <= tournament.endDate)
}

export function getCalendarDays(date) {
  const monthStart = startOfMonth(date)
  const calendarStart = startOfWeek(monthStart)
  const calendarEnd = endOfWeek(endOfMonth(date))
  const allDays = eachDayOfInterval({
    start: calendarStart,
    end: calendarEnd,
  })
  const paddedDays =
    allDays.length >= 42
      ? allDays
      : [
          ...allDays,
          ...Array.from({ length: 42 - allDays.length }, (_, index) =>
            addDays(calendarEnd, index + 1),
          ),
        ]

  return paddedDays.map((day) => ({
    dayNumber: format(day, 'd'),
    inMonth: isSameMonth(day, monthStart),
    iso: toIsoDate(day),
  }))
}

export function toIsoDate(date) {
  return format(date, 'yyyy-MM-dd')
}

export function formatDisplayDate(value) {
  return format(parseISO(value), 'EEEE, MMMM d')
}

export function formatTimeLabel(value) {
  const timeValue = toTimeInputValue(value)

  if (!timeValue) return value

  const [hourText, minuteText] = timeValue.split(':')
  const hour = Number(hourText)
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour % 12 || 12

  return `${displayHour}:${minuteText} ${suffix}`
}

export function getCheckInForEvent(checkIns, eventId) {
  return checkIns.find((checkIn) => checkIn.eventId === eventId)
}

export function getDefaultLoadForEvent(type) {
  if (['Game', 'Tournament', 'Conditioning'].includes(type)) return 'High'
  if (['Recovery', 'Recovery Day', 'Rest Day', 'Rest day'].includes(type)) return 'Low'

  return 'Medium'
}

export function createRecurringEvents(event) {
  const count = event.repeat === 'Does not repeat'
    ? 1
    : Math.max(1, Math.min(52, Number(event.repeatCount) || 1))

  return Array.from({ length: count }, (_, index) => {
    const date = parseISO(event.date)
    const nextDate = event.repeat === 'Daily'
      ? addDays(date, index)
      : event.repeat === 'Weekly'
        ? addDays(date, index * 7)
        : date

    return {
      ...event,
      date: toIsoDate(nextDate),
      id: index === 0 ? event.id : `event-${Date.now()}-${index}`,
      recurrenceRule: event.repeat === 'Does not repeat' ? {} : {
        count,
        frequency: event.repeat.toLowerCase(),
        seriesId: event.recurrenceRule?.seriesId ?? event.id,
      },
      load: isOtherActivityEvent(event) ? event.load : getDefaultLoadForEvent(event.type),
      title: getEventDisplayName(event),
    }
  })
}

export function getActivityKindForType(value) {
  const text = String(value ?? '').toLowerCase()
  if (/game|match|meet|race|competition|tournament|bout/.test(text)) return 'competition'
  if (/gym|strength|lift|weight/.test(text)) return 'strength'
  if (/conditioning|interval|tempo|hill/.test(text)) return 'conditioning'
  if (/rest|recovery|mobility|flexibility/.test(text)) return 'recovery'
  if (/practice|training|session|skill|team/.test(text)) return 'training'
  return 'other'
}

export function intensityFromLoad(value) {
  if (String(value).toLowerCase() === 'high') return 'high'
  if (String(value).toLowerCase() === 'low') return 'low'
  return 'moderate'
}

export function loadFromIntensity(value) {
  if (value === 'maximal' || value === 'high') return 'High'
  if (value === 'low') return 'Low'
  return 'Medium'
}

export function importanceFromAvailability(value) {
  if (value === 'Required max effort') return 'priority'
  if (value === 'Required') return 'important'
  return 'normal'
}

export function getEnvironmentForSurface(surface) {
  return /court|gym|indoor|simulator|platform|pool/i.test(surface) && !/outdoor|open water/i.test(surface) ? 'Indoor' : 'Outdoor'
}
