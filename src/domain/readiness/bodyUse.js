// Which parts of the body a session works, from 0 (not at all) to 1 (fully). The same
// answer says what a finished session tired out and what the next one will lean on.
import { getSport } from '../../data/sports'

const UPPER = { legs: 0.1, upper: 1 }
const LOWER = { legs: 1, upper: 0.1 }
const BOTH = { legs: 1, upper: 1 }

export function getBodyUse(event, sport) {
  if (!event) return BOTH
  const text = `${event.title ?? ''} ${event.type ?? event.plannedType ?? ''} ${event.eventSubtype ?? ''}`.toLowerCase()
  if (/upper|throws|pitching|bullpen/.test(text)) return UPPER
  if (/lower|\b(run|running|ride|bike|cycling|hike|hiking)\b/.test(text)) return LOWER
  if (/\b(gym|strength|lift|lifting)\b/.test(text)) return BOTH
  const { uses } = getSport(event.activityKey || sport)
  return { legs: uses.legs, upper: uses.arms }
}
