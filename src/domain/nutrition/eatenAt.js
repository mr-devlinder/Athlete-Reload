// When food was eaten, which isn't always when it was logged.
import { format } from 'date-fns'

const usualTimes = { Breakfast: '08:00', Dinner: '18:30', Lunch: '12:30', Snack: '15:00' }
// Logging breakfast in the afternoon almost never means eating it then.
const stillPlausibleUntil = { Breakfast: 11, Dinner: 23, Lunch: 16, Snack: 24 }
const LATE_MS = 20 * 60_000

// The first guess, as HH:MM. The athlete can change it.
export function guessEatenAt(meal, date, now = new Date()) {
  const isToday = date === format(now, 'yyyy-MM-dd')
  if (isToday && now.getHours() < (stillPlausibleUntil[meal] ?? 24)) return format(now, 'HH:mm')
  return usualTimes[meal] ?? '12:00'
}

// The two times saved with each food or drink. A time still to come today is taken as now.
export function stampIntake(date, time, now = new Date()) {
  const eaten = new Date(`${date}T${time || format(now, 'HH:mm')}:00`)
  return { addedAt: now.toISOString(), loggedAt: (eaten > now ? now : eaten).toISOString() }
}

export const wasLoggedLate = (entry) => Boolean(entry?.addedAt) && new Date(entry.addedAt) - new Date(entry.loggedAt) >= LATE_MS
