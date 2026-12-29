import { format, subDays } from 'date-fns'
import { isAllDayCheckInOpen, isAllDayEvent, isEventActionable, isRestDayEvent } from '../../utils/events'

export function normalizeScheduleItem(item, index) {
  const fallback = new Date()
  fallback.setDate(fallback.getDate() + index)
  const fallbackDate = [
    fallback.getFullYear(),
    String(fallback.getMonth() + 1).padStart(2, '0'),
    String(fallback.getDate()).padStart(2, '0'),
  ].join('-')

  const isAllDay = isAllDayEvent(item)
  const isOtherActivity = item.type === 'Other activity'
  const time = isAllDay ? '' : item.time ?? ''
  const customActivityName = isOtherActivity ? item.customActivityName ?? (item.title !== item.type ? item.title : '') : ''

  return {
    allDay: isAllDay,
    id: item.id ?? `event-${Date.now()}-${index}`,
    date: /^\d{4}-\d{2}-\d{2}$/.test(item.date ?? '') ? item.date : fallbackDate,
    load: item.load ?? (isAllDay ? 'Low' : 'Medium'),
    note: item.note ?? '',
    association: isOtherActivity ? item.association ?? 'None' : item.association ?? 'Personal',
    customActivityName,
    environment: item.environment ?? 'Outdoor',
    expectedDuration: isAllDay ? null : Number(item.expectedDuration ?? item.plannedMinutes ?? 60),
    location: item.location ?? '',
    surface: item.surface ?? 'Grass',
    time,
    title: customActivityName || (isAllDay ? item.type : item.title ?? item.type ?? 'Training'),
    type: item.type ?? 'Team practice',
    plannedMinutes: isAllDay ? undefined : Number(item.plannedMinutes ?? 0) || undefined,
  }
}

export function getTodayIso() {
  return format(new Date(), 'yyyy-MM-dd')
}

export function getSessionFromSchedule(events) {
  const eventType = events[0]?.type

  if (!eventType) return 'Rest day'
  if (['Rest Day', 'Rest day'].includes(eventType)) return 'Rest day'
  if (eventType === 'Game') return 'Game day'
  if (eventType === 'Recovery') return 'Recovery day'

  return eventType
}

export function getSessionFromEvent(event) {
  if (!event) return 'Rest day'
  if (isRestDayEvent(event)) return 'Rest day'
  if (event.type === 'Game') return 'Game day'
  if (event.type === 'Recovery') return 'Recovery day'

  return event.type
}

export function getCheckInEventOptions(schedule) {
  return sortScheduleEvents(schedule.filter((event) => isEventActionable(event) || isAllDayEvent(event)))
}

export function getDefaultLoadForEvent(type) {
  if (['Game', 'Tournament', 'Conditioning'].includes(type)) return 'High'
  if (['Recovery', 'Rest Day', 'Rest day'].includes(type)) return 'Low'

  return 'Medium'
}

export function getYesterdayLoadFromSchedule(schedule) {
  const yesterdayIso = format(subDays(new Date(), 1), 'yyyy-MM-dd')
  const yesterdayEvents = schedule.filter((event) => event.date === yesterdayIso)

  if (yesterdayEvents.some((event) => event.load === 'High')) return 'Hard'
  if (yesterdayEvents.some((event) => event.load === 'Medium')) return 'Moderate'
  if (yesterdayEvents.some((event) => event.load === 'Low')) return 'Light'

  return 'Rest'
}

export function getNextTodayEventAfter(schedule, eventId, todayIso, completedEventIds = new Set()) {
  const todaySchedule = sortScheduleEvents(schedule.filter((event) => event.date === todayIso && isEventActionable(event)))
  const currentIndex = todaySchedule.findIndex((event) => event.id === eventId)
  const laterEvents = todaySchedule.slice(Math.max(0, currentIndex + 1))

  return laterEvents.find((event) => !completedEventIds.has(event.id)) ?? laterEvents[0] ?? null
}

export function getNextScheduledEvent(schedule, event) {
  const sortedSchedule = sortScheduleEvents(schedule)
  const currentIndex = sortedSchedule.findIndex((item) => item.id === event.id)

  if (currentIndex < 0) return null

  return sortedSchedule.slice(currentIndex + 1)[0] ?? null
}

function getScheduleTimeValue(value = '') {
  const trimmed = String(value).trim()

  if (!trimmed) return 24 * 60

  const timeInputMatch = trimmed.match(/^(\d{1,2}):(\d{2})$/)

  if (timeInputMatch) {
    return Number(timeInputMatch[1]) * 60 + Number(timeInputMatch[2])
  }

  const displayMatch = trimmed.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i)

  if (!displayMatch) return 24 * 60

  const suffix = displayMatch[3].toUpperCase()
  let hour = Number(displayMatch[1])
  const minute = Number(displayMatch[2] ?? 0)

  if (suffix === 'PM' && hour !== 12) hour += 12
  if (suffix === 'AM' && hour === 12) hour = 0

  return hour * 60 + minute
}

export function sortScheduleEvents(events) {
  return [...events].sort((first, second) => {
    const dateCompare = String(first.date).localeCompare(String(second.date))

    if (dateCompare !== 0) return dateCompare

    return getScheduleTimeValue(first.time) - getScheduleTimeValue(second.time)
  })
}

export function isInsideCheckInWindow(event) {
  if (isAllDayEvent(event)) return event.date === getTodayIso() && isAllDayCheckInOpen(event)
  if (!isEventActionable(event)) return false
  if (!event?.date || !event?.time) return false
  const minutes = getScheduleTimeValue(event.time)
  if (minutes >= 24 * 60) return false
  const eventStartDate = new Date(`${event.date}T00:00:00`)
  eventStartDate.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
  const eventStart = eventStartDate.getTime()
  const now = Date.now()

  const isToday = event.date === getTodayIso()
  const hasStarted = eventStart <= now

  return (isToday && hasStarted) || (eventStart > now && eventStart - now <= 3 * 60 * 60 * 1000)
}
