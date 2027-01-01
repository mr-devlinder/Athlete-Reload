// The three recipes that best fit right now: how close the next session is, what kind it is,
// and what has already been eaten. This only ranks food; it isn't advice about what to eat.
import { format } from 'date-fns'
import { estimatePlannedMinutes, isCompetition, isEventActionable, parseEventDateTime } from '../../utils/events'
import { filterRecipes, getDefaultRecipeFilters } from './recipeFilters'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

// A serving that suits each moment.
const targets = {
  lastHour: { calories: 220, protein: 5, carbohydrates: 45, fats: 3, fiber: 2 },
  before: { calories: 500, protein: 22, carbohydrates: 80, fats: 10, fiber: 5 },
  after: { calories: 550, protein: 35, carbohydrates: 70, fats: 15, fiber: 7 },
  anytime: { calories: 450, protein: 25, carbohydrates: 50, fats: 18, fiber: 10 },
}
// How far off counts as one step, and how much each nutrient matters at each moment.
const scale = { calories: 200, protein: 12, carbohydrates: 25, fats: 8, fiber: 4 }
const weights = {
  lastHour: { calories: 1, protein: 0.5, carbohydrates: 1, fats: 1.5, fiber: 1.5 },
  before: { calories: 0.5, protein: 0.5, carbohydrates: 1.5, fats: 1, fiber: 1 },
  after: { calories: 0.5, protein: 1.5, carbohydrates: 1, fats: 0.3, fiber: 0.2 },
  anytime: { calories: 0.5, protein: 1, carbohydrates: 0.3, fats: 0.3, fiber: 1 },
}

function timesOf(event) {
  const start = isEventActionable(event) ? parseEventDateTime(event)?.getTime() : null
  if (start == null) return null
  const minutes = Number(event.plannedMinutes ?? event.expectedDuration) || estimatePlannedMinutes(event.load)
  return { end: start + minutes * MINUTE, event, start }
}

// Where "now" sits: the last hour before a session, after one, ahead of one, or neither.
export function getPickMoment({ lastEvent, nextEvent, now = new Date() } = {}) {
  const at = new Date(now).getTime()
  const sessions = [lastEvent, nextEvent].map(timesOf).filter(Boolean)
  const next = sessions.filter(({ start }) => start > at).sort((a, b) => a.start - b.start)[0]
  if (next && next.start - at <= 1.25 * HOUR) return { event: next.event, moment: 'lastHour' }
  // During a session, what matters is what comes when it's over.
  const done = sessions.filter(({ end, start }) => start <= at && at - end <= 2 * HOUR).sort((a, b) => b.end - a.end)[0]
  if (done) return { event: done.event, moment: 'after' }
  if (next && next.start - at <= 4 * HOUR) return { event: next.event, moment: 'before' }
  return { event: next?.event ?? null, moment: 'anytime' }
}

function targetFor(tab, { event, moment }, eaten, now) {
  const target = { ...targets[moment] }
  const kind = `${event?.type ?? ''} ${event?.eventSubtype ?? ''} ${event?.title ?? ''}`.toLowerCase()
  if (event && (isCompetition(event) || event.load === 'High')) target.carbohydrates *= 1.2
  else if (event && (event.load === 'Low' || /light|mobility|walkthrough/.test(kind))) target.carbohydrates *= 0.7
  if (moment === 'after' && /lift|gym|strength|weight/.test(kind)) target.protein *= 1.2

  // A meal just eaten means something smaller; little eaten by afternoon means something bigger.
  const justAte = eaten.some((entry) => entry.meal !== 'Snack' && now - new Date(entry.loggedAt) <= 1.5 * HOUR)
  const total = (key) => eaten.reduce((sum, entry) => sum + (Number(entry[key]) || 0), 0)
  let size = tab === 'Snacks' ? 0.5 : 1
  if (justAte) size *= 0.5
  else if (new Date(now).getHours() >= 14 && total('calories') < 800) size *= 1.2
  for (const key of Object.keys(target)) target[key] *= size
  if (new Date(now).getHours() >= 16 && total('protein') < 50 && moment !== 'lastHour') target.protein *= 1.3
  return target
}

const tagFor = { lastHour: 'Before', before: 'Before', after: 'After' }

export function pickGoodPicks(tab, { filters, lastEvent, loggedEntries = [], nextEvent, now = new Date(), profile } = {}) {
  const at = new Date(now)
  const today = format(at, 'yyyy-MM-dd')
  const eaten = loggedEntries.filter((entry) => !entry.loggedAt || (format(new Date(entry.loggedAt), 'yyyy-MM-dd') === today && new Date(entry.loggedAt) <= at))
  const had = new Set(eaten.map((entry) => String(entry.name ?? entry.foodName ?? '').toLowerCase()))
  const moment = getPickMoment({ lastEvent, nextEvent, now: at })
  const target = targetFor(tab, moment, eaten, at)
  const weight = weights[moment.moment]
  const distance = (recipe) => Object.keys(target).reduce((sum, key) => sum + weight[key] * (Math.abs(recipe.nutrients[key] - target[key]) / scale[key]), 0)
    - (recipe.tabs.includes(tagFor[moment.moment]) ? 1.5 : 0)
    + (had.has(recipe.name.toLowerCase()) ? 3 : 0)
  return filterRecipes({ ...(filters ?? getDefaultRecipeFilters(profile)), tab })
    .map((recipe) => ({ recipe, score: distance(recipe) }))
    .sort((a, b) => a.score - b.score || a.recipe.id.localeCompare(b.recipe.id))
    .slice(0, 3)
    .map(({ recipe }) => recipe)
}
