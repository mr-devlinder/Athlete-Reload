// How much food a day needs: an everyday amount, plus what training that day takes, plus
// extra carbs around games long and hard enough to drain them.
import { addDays, format, parseISO } from 'date-fns'
import { getEnergyCost, getEventSport } from '../../data/sports'
import { estimatePlannedMinutes, isCanceled, isCompetition, isEventActionable } from '../../utils/events'
import { getNutritionSafetyContext } from './nutritionSafety'

// Resting energy times this covers a normal day without training.
const EVERYDAY = 1.6
const PLANNED_EFFORT = { High: 8, Medium: 6, Low: 3 }

// The UEFA expert group's range is 6–8 g of carbs per kg the day before, of and after a match.
// https://bjsm.bmj.com/content/55/8/416
const GAME_CARBS_PER_KG = 7
const LEAST_FAT_PER_KG = 0.9
const USUAL_FAT_SHARE = 0.3
const PROTEIN_PER_KG = { normal: 1.6, muscle: 2 }
const DRAINING_MINUTES = 40
const DRAINING_ENERGY = 6

const GOAL_KCAL = { 'Gain muscle': 200, 'Gain weight': 250, 'Lose weight': -250 }
const muscleGoals = ['Gain muscle', 'Improve strength']

export function calculateDailyEnergyContext(profile = {}, schedule = [], date, checkouts = []) {
  const weightKg = Number(profile.weightKg)
  const heightCm = Number(profile.heightCm)
  const age = Number(profile.age ?? profile.ageYears)
  const safety = getNutritionSafetyContext(profile)
  if (!weightKg || !heightCm || !age) return { day: null, midpointKcal: null, safety }

  const physiologySex = String(profile.physiologySex ?? '').toLowerCase()
  const offset = physiologySex === 'male' ? 5 : physiologySex === 'female' ? -161 : -78
  const everyday = (10 * weightKg + 6.25 * heightCm - 5 * age + offset) * EVERYDAY

  const day = describeDay(profile, schedule, date, checkouts)
  const training = day.sessions.reduce((total, session) => total + sessionKcal(session, weightKg), 0)
  const main = mainGoal(profile)
  // Losing weight only ever trims a day with nothing on or around it, and never under 18.
  const isTrimmed = main === 'Lose weight' && safety.allowAutomatedDeficit && !day.sessions.length && !day.game
  const adjustment = main === 'Lose weight' && !isTrimmed ? 0 : GOAL_KCAL[main] ?? 0
  const proteinG = weightKg * (muscleGoals.includes(main) ? PROTEIN_PER_KG.muscle : PROTEIN_PER_KG.normal)

  const needed = everyday + training + adjustment
  const carbs = day.game ? weightKg * GAME_CARBS_PER_KG : 0
  const midpointKcal = Math.round(Math.max(needed, carbs * 4 + proteinG * 4 + weightKg * LEAST_FAT_PER_KG * 9))
  const fatG = carbs ? Math.min((midpointKcal * USUAL_FAT_SHARE) / 9, (midpointKcal - carbs * 4 - proteinG * 4) / 9) : (midpointKcal * USUAL_FAT_SHARE) / 9

  return {
    carbohydratesG: Math.round((midpointKcal - proteinG * 4 - fatG * 9) / 4),
    day: { ...day, isTrimmed, moreThanDayOff: midpointKcal - Math.round(everyday + (isTrimmed || main === 'Lose weight' ? 0 : adjustment)) },
    fatG: Math.round(fatG),
    midpointKcal,
    physiologyAssumption: physiologySex || 'neutral_estimate',
    proteinG: Math.round(proteinG),
    safety,
  }
}

// What's on that day, and the closest game that changes how to eat.
function describeDay(profile, schedule, date, checkouts) {
  const on = (offset) => {
    const iso = format(addDays(parseISO(date), offset), 'yyyy-MM-dd')
    return getSessions(profile, schedule, iso, checkouts)
  }
  const sessions = on(0)
  const before = isDraining(sessions) ? null : on(1)
  const after = isDraining(sessions) ? null : on(-1)
  const game = isDraining(sessions) ? { event: biggest(sessions), when: 'today' }
    : isDraining(before) ? { event: biggest(before), when: 'tomorrow' }
      : isDraining(after) ? { event: biggest(after), when: 'yesterday' } : null
  return {
    canceled: schedule.filter((event) => event.date === date && isCanceled(event)).at(-1) ?? null,
    game,
    sessions,
    skipped: schedule.find((event) => event.date === date && isEventActionable(event) && satOut(checkoutFor(event, checkouts))) ?? null,
  }
}

// Real minutes and effort once there's a checkout, the plan until then.
export function getSessions(profile, schedule, date, checkouts = []) {
  return schedule.filter((event) => event.date === date && isEventActionable(event)).map((event) => {
    const checkout = checkoutFor(event, checkouts)
    const planned = Number(event.expectedDuration ?? event.plannedMinutes) || estimatePlannedMinutes(event.load)
    return {
      effort: checkout ? Number(checkout.difficulty) || 0 : isCompetition(event) ? PLANNED_EFFORT.High : PLANNED_EFFORT[event.load] ?? PLANNED_EFFORT.Medium,
      energy: getEnergyCost(getEventSport(event, profile), event.type),
      event,
      isDone: Boolean(checkout),
      minutes: checkout ? (satOut(checkout) ? 0 : Number(checkout.actualMinutes) || 0) : planned,
    }
  }).filter(({ minutes }) => minutes > 0)
}

// The cost above rest, since the everyday amount already covers rest. Effort of 8 is the published cost.
const sessionKcal = ({ effort, energy, minutes }, weightKg) => ((energy - 1) * (effort / 8) * weightKg * minutes) / 60

const games = (sessions) => sessions.filter(({ energy, event }) => isCompetition(event) && energy >= DRAINING_ENERGY)
const isDraining = (sessions) => games(sessions).reduce((total, { minutes }) => total + minutes, 0) >= DRAINING_MINUTES
const biggest = (sessions) => games(sessions).sort((first, second) => second.minutes - first.minutes)[0].event

// Whether one event alone is enough to eat extra carbs for.
export const isDrainingEvent = (event, profile) => isDraining(getSessions(profile, [event], event.date))

const checkoutFor = (event, checkouts) => checkouts.find((checkout) => checkout.eventId === event.id)
const satOut = (checkout) => checkout?.participation === 'Did not participate'

function mainGoal(profile) {
  const goals = profile.goals ?? []
  const main = goals.find((goal) => goal?.priority === 'primary') ?? goals[0]
  return main?.name ?? main
}
