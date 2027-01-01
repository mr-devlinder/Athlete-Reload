export function estimatePlannedMinutes(load = 'Medium') {
  if (load === 'High') return 90
  if (load === 'Low') return 35

  return 60
}

// Whole words, so golf's "Short game practice" is practice and its "Round" is not.
export function isCompetition(event) {
  const text = `${event?.type ?? ''} ${event?.title ?? ''}`
  return /\b(game|match|meet|race|round|bout|competition|tournament)\b/i.test(text) && !/\bshort game\b/i.test(text)
}

const hardKinds = /^(conditioning|scrimmage|full contact|sparring|intervals|hills|sprints|match play|power)$/i
const easyKinds = /^(light|easy|walkthrough|mobility|range|short game|putting|technique)$/i

export function getDefaultLoad(type, kind = '') {
  if (isCompetition({ type }) || hardKinds.test(kind)) return 'High'
  return easyKinds.test(kind) || isAllDayEvent({ type }) ? 'Low' : 'Medium'
}

// The ones worth preparing for differently.
export const isBigGame = (event) => isCompetition(event) && /^(knockout|final|championship)$/i.test(event?.eventSubtype ?? '')

// A check-in is for the day it was made, so moving an event to another day asks again.
export const isCheckInFor = (entry, event) => Boolean(event) && entry.eventId === event.id && entry.checkInType !== 'post_event' && (!entry.date || !event.date || entry.date === event.date)

export const isCanceled = (event) => Boolean(event?.canceledAt)

export function isRestDayEvent(event) {
  return ['rest day', 'rest'].includes(String(event?.type ?? '').trim().toLowerCase())
}

export function isRecoveryDayEvent(event) {
  return String(event?.type ?? '').trim().toLowerCase() === 'recovery day'
}

export function isAllDayEvent(event) {
  return isRestDayEvent(event) || isRecoveryDayEvent(event)
}

export function isOtherActivityEvent(event) {
  return String(event?.type ?? '').trim().toLowerCase() === 'other activity'
}

export function isEventActionable(event) {
  return Boolean(event) && !isAllDayEvent(event) && !isCanceled(event)
}

export function getAllDayCheckInOpenTime(event) {
  if (!isAllDayEvent(event) || !event?.date) return null
  return new Date(`${event.date}T12:00:00`)
}

export function isAllDayCheckInOpen(event, now = new Date()) {
  const openTime = getAllDayCheckInOpenTime(event)
  return Boolean(openTime && openTime <= now)
}

export function parseEventDateTime(event) {
  if (!event?.date) return null

  const time = event.time?.trim()

  if (!time && event.allDay && isEventActionable(event)) {
    return new Date(`${event.date}T18:00:00`)
  }
  if (!time) return null

  const dateMatch = event.date.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const timeMatch = time.match(/^(\d{1,2}):(\d{2})(?:\s*([AaPp][Mm]))?$/)

  if (!dateMatch || !timeMatch) return null

  const [, year, month, day] = dateMatch
  const [, hourText, minuteText, period] = timeMatch
  let hour = Number(hourText)
  const minute = Number(minuteText)

  if (minute > 59 || hour > 23 || hour < 0) return null

  if (period) {
    if (hour < 1 || hour > 12) return null
    hour = hour % 12 + (period.toLowerCase() === 'pm' ? 12 : 0)
  }

  return new Date(Number(year), Number(month) - 1, Number(day), hour, minute)
}

export function hasEventStarted(event, now = new Date()) {
  if (!isEventActionable(event)) return false
  const eventDate = parseEventDateTime(event)

  return eventDate ? eventDate <= now : false
}

export function getCheckoutForEvent(checkouts, eventId) {
  return checkouts.find((checkout) => checkout.eventId === eventId)
}
