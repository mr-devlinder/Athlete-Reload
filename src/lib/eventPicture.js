// A picture of the place an event happens, with nobody in it. Anything without one of its
// own, and a day off, gets the lake.
const files = import.meta.glob('../assets/events/*.webp', { eager: true, import: 'default', query: '?url' })
const pictures = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.match(/([\w-]+)\.webp$/)[1], url]))

const bySport = {
  Baseball: 'baseball', Basketball: 'basketball', 'Cross country': 'run', Cycling: 'cycling', Football: 'football',
  'General fitness': 'workout', Golf: 'golf', Gymnastics: 'gymnastics', Hockey: 'hockey', Lacrosse: 'lacrosse',
  'Martial arts': 'mat', Rowing: 'rowing', Rugby: 'rugby', Running: 'run', Soccer: 'game', Softball: 'baseball',
  Swimming: 'swim', Tennis: 'tennis', 'Track and field': 'track', Volleyball: 'volleyball', 'Weight training': 'lift',
  Wrestling: 'mat',
}

export function eventPictureName(event, sport) {
  if (!event) return 'rest'
  const text = `${event.title ?? ''} ${event.eventSubtype ?? ''} ${event.surface ?? ''}`.toLowerCase()
  if (event.type === 'Lift') return /lower/.test(text) ? 'legs' : 'lift'
  if (event.type === 'Ride') return 'cycling'
  if (event.type === 'Run' || (event.type === 'Workout' && /running/.test(text))) return 'run'
  if (event.type === 'Workout') return /mobility/.test(text) ? 'rest' : 'workout'
  if (event.type === 'Other activity') return 'rest'
  const own = event.activityKey || sport
  if (own === 'Soccer' && /futsal|indoor/.test(text)) return 'futsal'
  return bySport[own] ?? 'rest'
}

export const eventPicture = (event, sport) => pictures[eventPictureName(event, sport)]
