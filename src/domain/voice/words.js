// The words every message is built from: what to call an event, when it is, and what to eat.
import { format } from 'date-fns'
import { modernType } from '../../data/sports'
import { isBigGame, isCompetition } from '../../utils/events'

const HOUR = 3_600_000
const DAY = 24 * HOUR

// Read as "your game" but "practice", never "your practice".
const withoutArticle = new Set(['practice'])

export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)
const uncapitalize = (text) => text.charAt(0).toLowerCase() + text.slice(1)

// One word (or two) for an event, a checkout or a saved record.
export function eventWord(event = {}) {
  const saved = String(event?.type || event?.plannedType || event?.title || 'practice').trim()
  if (/^other activity$/i.test(saved)) return uncapitalize(String(event.customActivityName || event.title || 'session').trim())
  const word = modernType(saved, event?.activityKey).type.toLowerCase()
  const kind = String(event?.eventSubtype ?? '').toLowerCase()
  if (!isCompetition({ type: saved })) return word
  return ['final', 'scrimmage'].includes(kind) ? kind : isBigGame({ ...event, type: saved }) ? `${kind} ${word}` : word
}

const against = (event) => (event?.opponent?.trim() ? ` vs ${event.opponent.trim()}` : '')

// The opponent is worth saying once. After that, "the final" is enough.
export function theEventShort(event) {
  const word = eventWord(event)
  return `${withoutArticle.has(word) ? '' : word === 'final' ? 'the ' : 'your '}${word}`
}

export const theEvent = (event) => `${theEventShort(event)}${against(event)}`

export const eventTitle = (event) => `${capitalize(eventWord(event))}${against(event)}`

// "a hard 90-minute game vs Riverside", "a hard 90 minutes of practice"
export function amountOf(event, minutes, feel) {
  const word = eventWord(event)
  const article = /^[aeiou]/.test(feel) ? 'an' : 'a'
  if (!minutes) return `${article} ${feel} ${withoutArticle.has(word) ? `${word} session` : word}${against(event)}`
  return withoutArticle.has(word) ? `${article} ${feel} ${minutes} minutes of ${word}` : `${article} ${feel} ${minutes}-minute ${word}${against(event)}`
}

export const clock = (date) => format(date, new Date(date).getMinutes() ? 'h:mm a' : 'h a')

const startOfDay = (date) => new Date(date).setHours(0, 0, 0, 0)
export const daysApart = (from, to) => Math.round((startOfDay(to) - startOfDay(from)) / DAY)

// "at 7 PM", "tomorrow at 7 PM", "on Saturday at 7 PM"
export function whenIs(date, now) {
  const days = daysApart(now, date)
  const day = days <= 0 ? '' : days === 1 ? 'tomorrow ' : days < 7 ? `on ${format(date, 'EEEE')} ` : `on ${format(date, 'MMM d')} `
  return `${day}at ${clock(date)}`
}

// "yesterday's game vs Riverside"
export function pastEvent(event, date, now) {
  const days = daysApart(date, now)
  const hour = new Date(date).getHours()
  const day = days === 0 ? (hour < 12 ? 'this morning' : hour < 17 ? 'this afternoon' : 'this evening') : days === 1 ? (hour >= 17 ? 'last night' : 'yesterday') : format(date, 'EEEE')
  return `${day}’s ${eventWord(event)}${against(event)}`
}

export function timeUntil(milliseconds) {
  const minutes = Math.max(1, Math.round(milliseconds / 60_000))
  if (minutes < 90) return `${minutes} minutes`
  const hours = Math.round(minutes / 60)
  return `${hours} hours`
}

// A different line each day: with two or more to choose from, never the same two days running.
export const pick = (options, now, offset = 0) => options[(Math.floor(startOfDay(now) / DAY + 0.5) + offset) % options.length]

export function mealName(date) {
  const hour = new Date(date).getHours()
  return hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 17 ? 'a late lunch' : 'dinner'
}

const meals = [
  { name: 'pasta with chicken', not: ['Vegetarian', 'Vegan', 'Gluten-free', 'Halal', 'Kosher'] },
  { name: 'a rice and bean bowl', not: [] },
  { name: 'a chicken burrito', not: ['Vegetarian', 'Vegan', 'Gluten-free', 'Halal', 'Kosher'] },
  { name: 'a baked potato with beans', not: [] },
  { name: 'salmon and rice', not: ['Vegetarian', 'Vegan', 'Halal', 'Kosher'] },
  { name: 'a tofu rice bowl', not: [] },
]
const breakfasts = [
  { name: 'eggs on toast', not: ['Vegan', 'Gluten-free'] },
  { name: 'oatmeal with banana', not: ['Gluten-free'] },
  { name: 'peanut butter toast and fruit', not: ['Gluten-free'] },
  { name: 'rice cakes with peanut butter and banana', not: [] },
  { name: 'potatoes with beans', not: [] },
]
const snacks = [
  { name: 'a banana', not: [] },
  { name: 'toast with honey', not: ['Vegan', 'Gluten-free'] },
  { name: 'applesauce', not: [] },
  { name: 'a handful of pretzels', not: ['Gluten-free'] },
  { name: 'rice cakes with jam', not: [] },
]

// Two ideas that fit the athlete's diet. With an allergy on file, no food is named.
export function foodIdeas(kind, profile, now, offset = 0) {
  const allergies = [profile?.allergies, profile?.foodAllergies].flat().filter(Boolean)
  if (allergies.length) return kind === 'snack' ? 'a small snack you know is safe for your allergies' : 'a meal you know is safe for your allergies'
  const diet = [profile?.dietaryPreferences].flat().filter(Boolean).join(' ').toLowerCase()
  const options = { breakfast: breakfasts, meal: meals, snack: snacks }[kind].filter((food) => !food.not.some((name) => diet.includes(name.toLowerCase())))
  return `${pick(options, now, offset).name} or ${pick(options, now, offset + 1).name}`
}

export const joinWords = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0] ?? '')
