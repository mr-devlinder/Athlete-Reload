import { format } from 'date-fns'
import { hasEventStarted, isAllDayEvent, isCanceled, isEventActionable, parseEventDateTime } from '../../utils/events'
import { getCanceledNote } from '../../domain/events/eventDetails'
import { formatHydration } from '../../utils/units'

const CHECK_IN_WINDOW_MS = 3 * 60 * 60 * 1000

export function formatTimeLabel(value) {
  if (!value) return ''
  if (!/^\d{2}:\d{2}$/.test(value)) return value

  const [hourText, minuteText] = value.split(':')
  const hour = Number(hourText)
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour % 12 || 12

  return `${displayHour}:${minuteText} ${suffix}`
}

export function getTodayPlan(schedule, history, checkouts, dailyWellness, recoveryCompletions, now, unitSystem) {
  const todayIso = toIsoDate(now)
  const todayEvents = schedule
    .filter((event) => event.date === todayIso && !isAllDayEvent(event))
    .sort((first, second) => parseEventDateTime(first) - parseEventDateTime(second))
  const activeEvent = todayEvents.find((event) =>
    isEventActionable(event) && !checkouts.some((checkout) => checkout.eventId === event.id)
  )

  const eventMoments = todayEvents.map((event) => {
      if (isCanceled(event)) return { ...event, action: null, kind: 'event', status: getCanceledNote(event), statusTone: 'canceled' }
      const hasPre = history.some((entry) => entry.eventId === event.id)
      const hasPost = checkouts.some((checkout) => checkout.eventId === event.id)
      const eventStarted = hasEventStarted(event)
      const isActiveEvent = event.id === activeEvent?.id

      if (hasPost) return { ...event, action: null, kind: 'event complete', status: 'Done', statusTone: 'complete' }
      if (isActiveEvent && eventStarted && hasPre) {
        return { ...event, action: 'post', kind: 'event checkout-due', status: 'Ready to check out', statusTone: 'warning' }
      }
      if (hasPre || !isActiveEvent) return { ...event, action: null, kind: 'event', status: hasPre ? 'Checked in' : event.plannedMinutes ? `${event.plannedMinutes} min` : '', statusTone: 'ready' }

      const eventTime = parseEventDateTime(event)
      if (eventTime && eventTime - now > CHECK_IN_WINDOW_MS) {
        return { ...event, action: null, kind: 'event', status: `Check-in opens at ${format(new Date(eventTime - CHECK_IN_WINDOW_MS), 'h:mm a')}`, statusTone: 'ready' }
      }
      return { ...event, action: 'pre', kind: 'event checkin-due', status: 'Check-in is open', statusTone: 'pending' }
    })

  const nutritionEntries = dailyWellness?.date === todayIso ? (dailyWellness.nutritionEntries ?? []) : []
  const fuelingMoments = nutritionEntries.length ? [{
    id: 'home-fueling',
    kind: 'fueling',
    sortValue: latestTimeValue(nutritionEntries.map((entry) => entry.loggedAt), 8 * 60),
    timeLabel: getLatestTimeLabel(nutritionEntries.map((entry) => entry.loggedAt), 'Today'),
    title: `${nutritionEntries.length} fueling item${nutritionEntries.length === 1 ? '' : 's'} logged`,
    status: summarizeLoggedMeals(nutritionEntries),
  }] : []
  const hydrationMoments = Number(dailyWellness?.hydrationMl) >= 1 && dailyWellness?.date === todayIso ? [{
    id: 'home-hydration',
    kind: 'hydration',
    sortValue: latestTimeValue((dailyWellness.mealTiming?.waterEntries ?? []).map((entry) => entry.loggedAt), 8 * 60 + 1),
    timeLabel: getLatestTimeLabel((dailyWellness.mealTiming?.waterEntries ?? []).map((entry) => entry.loggedAt), 'Today'),
    title: `${formatHydration(dailyWellness.hydrationMl, unitSystem)} of water`,
    status: '',
  }] : []
  const recoveryMoments = (recoveryCompletions ?? []).filter((entry) => String(entry.completedAt ?? '').slice(0, 10) === todayIso).slice(0, 1).map((entry) => ({
    id: `home-recovery-${entry.id}`,
    kind: 'recovery',
    sortValue: latestTimeValue([entry.completedAt], 22 * 60),
    timeLabel: getLatestTimeLabel([entry.completedAt], 'Today'),
    title: 'Recovery routine completed',
    status: entry.details?.plan?.routine?.title ?? '',
  }))

  return [...fuelingMoments, ...hydrationMoments, ...eventMoments.map((event) => ({ ...event, sortValue: getEventMinute(event) })), ...recoveryMoments]
    .sort((first, second) => first.sortValue - second.sortValue)
}

export function getRelevantCheckIn(history, event, now) {
  const todayIso = toIsoDate(now)
  if (event?.id) return history.filter((entry) => entry.checkInType !== 'post_event' && entry.eventId === event.id).sort((first, second) => String(second.createdAt ?? second.date).localeCompare(String(first.createdAt ?? first.date)))[0] ?? null
  return history.filter((entry) => entry.date === todayIso && entry.checkInType !== 'post_event').sort((first, second) => String(second.createdAt ?? '').localeCompare(String(first.createdAt ?? '')))[0] ?? null
}

function getEventMinute(event) { const [hours = 23, minutes = 59] = String(event?.time ?? '23:59').split(':').map(Number); return hours * 60 + minutes }

function latestTimeValue(values, fallback) { const dates = values.map((value) => new Date(value)).filter((value) => !Number.isNaN(value.getTime())); return dates.length ? Math.max(...dates.map((value) => value.getHours() * 60 + value.getMinutes())) : fallback }

function getLatestTimeLabel(values, fallback) { const dates = values.map((value) => new Date(value)).filter((value) => !Number.isNaN(value.getTime())); return dates.length ? format(new Date(Math.max(...dates.map(Number))), 'h:mm a') : fallback }

function summarizeLoggedMeals(entries) { const meals = [...new Set(entries.map((entry) => entry.meal).filter(Boolean))]; return meals.length ? `${meals.join(', ')}` : '' }

export function getNextEvent(schedule, now) {
  return schedule
    .filter((event) => isEventActionable(event) && parseEventDateTime(event) > now)
    .sort((first, second) => parseEventDateTime(first) - parseEventDateTime(second))[0]
}

export function getCheckInReminder(schedule, history, now) {
  const threeHoursFromNow = new Date(now.getTime() + CHECK_IN_WINDOW_MS)

  return schedule.find((event) => {
    if (!isEventActionable(event)) return false
    const eventDate = parseEventDateTime(event)
    const hasPreCheckIn = history.some((entry) => entry.eventId === event.id)
    const isToday = event.date === toIsoDate(now)

    return isToday && eventDate && eventDate > now && eventDate <= threeHoursFromNow && !hasPreCheckIn
  })
}

function toIsoDate(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
