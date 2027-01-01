// What the top card on Today is about.
import { format } from 'date-fns'
import { getEventDetails } from '../../domain/events/eventDetails'
import { eventTitle, theEvent, whenIs } from '../../domain/voice/words'
import { estimatePlannedMinutes, getCheckoutForEvent, isCheckInFor, isEventActionable, parseEventDateTime } from '../../utils/events'

const HOUR = 3_600_000
const CHECK_IN_WINDOW_MS = 3 * HOUR
const EVENING_HOUR = 18

export function getHeadline({ chain = new Map(), checkouts = [], history = [], now = new Date(), schedule = [] }) {
  const today = format(now, 'yyyy-MM-dd')
  const sessions = schedule.filter((event) => isEventActionable(event) && !getCheckoutForEvent(checkouts, event.id))
    .map((event) => ({ end: endOf(event), event, start: parseEventDateTime(event) }))
    .filter(({ start }) => start)
    .sort((first, second) => first.start - second.start)
  const todays = sessions.filter(({ event }) => event.date === today)
  const upcoming = sessions.find(({ start }) => start > now)
  const isDayOff = !schedule.some((event) => event.date === today && isEventActionable(event))
  const chosen = todays.find(({ end, start }) => start <= now && now < end)
    ?? todays.find(({ start }) => start > now)
    // Over, but nobody has said how it went.
    ?? todays.at(-1)
    ?? (isDayOff && now.getHours() < EVENING_HOUR ? null : upcoming)
  const readiness = upcoming && chain.get((chosen ?? upcoming).event.id)
  const checkIn = chosen && latestCheckIn(history, chosen.event)
  const plan = readiness?.plan ?? checkIn?.recommendation ?? null

  if (!chosen) return {
    action: null,
    event: null,
    note: isDayOff && upcoming ? `Next is ${theEvent(upcoming.event)} ${whenIs(upcoming.start, now)}.` : '',
    plan,
    title: isDayOff ? 'Day off' : 'You’re done for today',
    when: format(now, 'EEEE, MMMM d'),
  }

  const { event, start } = chosen
  const message = plan?.message
  const aboutTraining = message?.kinds?.includes('training')
  const canCheckIn = !checkIn && start > now && start - now <= CHECK_IN_WINDOW_MS
  return {
    action: canCheckIn ? 'check-in' : null,
    event,
    isSoFar: Boolean(readiness?.plan) && !readiness.checkedIn,
    // The reason already names the last session when that's what it's about.
    note: aboutTraining ? '' : [readiness?.change, readiness?.turnaround].filter(Boolean).map((line) => `${line}.`).join(' '),
    plan,
    title: eventTitle(event),
    // Food has its own place on the list.
    todo: message?.kinds?.length && message.kinds[0] !== 'fuel' && start > now ? message.todo : '',
    when: [event.date === today ? `Today, ${format(start, 'h:mm a')}` : format(start, 'EEEE, MMM d, h:mm a'), getEventDetails(event)].filter(Boolean).join(' · '),
    why: message?.short ?? message?.why ?? '',
  }
}

const endOf = (event) => {
  const start = parseEventDateTime(event)
  return start && new Date(start.getTime() + (Number(event.plannedMinutes ?? event.expectedDuration) || estimatePlannedMinutes(event.load)) * 60_000)
}

const latestCheckIn = (history, event) => history.filter((entry) => isCheckInFor(entry, event))
  .sort((first, second) => String(second.createdAt ?? second.date).localeCompare(String(first.createdAt ?? first.date)))[0] ?? null
