import { isCompetition, isEventActionable, parseEventDateTime } from '../../utils/events'
import { theEvent } from '../voice/words'
import { turnaround as config } from './weights'

const HOUR = 3_600_000

// The note for an event that starts soon after another one ends, or '' when there is room.
export function getTurnaround(event, schedule = [], checkouts = []) {
  const start = isEventActionable(event) && parseEventDateTime(event)
  if (!start) return ''

  const previous = schedule
    .filter((item) => item.id !== event.id && isEventActionable(item) && parseEventDateTime(item) < start)
    .map((item) => {
      const checkout = checkouts.find((entry) => entry.eventId === item.id)
      const minutes = Number(checkout?.actualMinutes ?? item.plannedMinutes ?? item.expectedDuration ?? 60)
      return { item, checkout, end: new Date(parseEventDateTime(item).getTime() + minutes * 60_000) }
    })
    .filter(({ checkout }) => checkout?.participation !== 'Did not participate')
    .sort((first, second) => second.end - first.end)[0]
  if (!previous) return ''

  const hours = Math.max(0, (start - previous.end) / HOUR)
  const hard = isCompetition(previous.item) || previous.item.load === 'High' || Number(previous.checkout?.difficulty) >= config.hardEffort
  if (hours >= (hard ? config.afterHardHours : config.shortHours)) return ''

  const rounded = Math.round(hours)
  return hours < 1 ? `Right after ${theEvent(previous.item)}` : `Only ${rounded} ${rounded === 1 ? 'hour' : 'hours'} after ${theEvent(previous.item)}`
}
