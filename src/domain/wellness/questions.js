// The questions asked before and after a session, and what the answers are saved as.
// Every answer is one tap, and an untouched question stays unknown.
import { isCompetition } from '../../utils/events'

const hasAnswer = (value) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))

// Only asked once they're sore enough for it to change the plan.
const whereSore = (field, level) => ({ field, label: 'Where are you sore?', options: [['Legs', 'legs'], ['Upper body', 'upper'], ['All over', 'all']], when: (answers) => Number(answers[level]) >= 3 })

export const beforeQuestions = [
  { field: 'ready', label: 'How ready do you feel?', options: [['Not at all', 1], ['Not really', 2], ['Kind of', 3], ['Ready', 4], ['Can’t wait', 5]] },
  { field: 'energy', label: 'How’s your energy?', options: [['Empty', 1], ['Low', 2], ['OK', 3], ['Good', 4], ['Full', 5]] },
  { field: 'sleep', label: 'How many hours did you sleep?', options: [['Under 5', 4], ['5', 5], ['6', 6], ['7', 7], ['8', 8], ['9+', 9]] },
  { field: 'soreness', label: 'How does your body feel?', options: [['Fresh', 0], ['A bit sore', 2], ['Sore', 3], ['Very sore', 5]] },
  whereSore('soreArea', 'soreness'),
  { field: 'illnessSymptoms', label: 'Feeling sick?', options: [['No', 0], ['A little', 2], ['Yes', 4]] },
]

export const afterQuestions = {
  effort: { field: 'difficulty', label: 'How hard was it?', options: [['Very easy', 2], ['Easy', 4], ['Solid', 6], ['Hard', 8], ['All-out', 10]] },
  feel: [
    { field: 'postFatigue', label: 'How tired are you now?', options: [['Not tired', 0], ['A bit', 2], ['Tired', 3], ['Wiped', 5]] },
    { field: 'postSoreness', label: 'How sore are you now?', options: [['Not sore', 0], ['A bit', 2], ['Sore', 3], ['Very sore', 5]] },
    whereSore('postSoreArea', 'postSoreness'),
  ],
}

const CRAMPS = 'Cramps'
export const symptomOptions = [['Dizzy', 'Dizziness'], ['Sick to your stomach', 'Nausea'], ['Headache', 'Headache'], ['Cramps', CRAMPS], ['Trouble breathing', 'Unusual shortness of breath'], ['Chest pain', 'Chest pain'], ['Fainted', 'Fainted']]

// Older answers used every number, so they light up the nearest choice.
export function nearestOption(options, value) {
  if (typeof options[0][1] === 'string') return value ?? null
  if (!hasAnswer(value)) return null
  return options.map(([, option]) => option).reduce((best, option) => (Math.abs(option - value) < Math.abs(best - value) ? option : best))
}

// A later event on the same day shares the same night's sleep, so reuse that answer.
export function getSleepAlreadyLogged(history = [], event, checkIn = {}) {
  if (!event?.date || hasAnswer(checkIn.sleep) || hasAnswer(checkIn.sleepQuality)) return {}
  const earlier = history.find((entry) => entry.date === event.date && entry.eventId !== event.id && hasAnswer(entry.sleep))
  return earlier ? { sleep: earlier.sleep, sleepQuality: earlier.sleepQuality ?? null } : {}
}

export function getCheckInMissing(checkIn = {}) {
  return [
    !hasAnswer(checkIn.ready) && 'ready',
    !hasAnswer(checkIn.energy) && 'energy',
    !hasAnswer(checkIn.soreness) && 'soreness',
    !hasAnswer(checkIn.illnessSymptoms) && 'sick',
    ...missingPain(checkIn),
  ].filter(Boolean)
}

export function getCheckoutMissing(draft = {}) {
  if (draft.amount === 'none') return []
  return [
    !draft.amount && 'amount',
    draft.amount === 'less' && !(Number(draft.minutes) > 0) && 'minutes',
    !hasAnswer(draft.difficulty) && 'difficulty',
    !hasAnswer(draft.postFatigue) && 'postFatigue',
    !hasAnswer(draft.postSoreness) && 'postSoreness',
    ...missingPain(draft),
    !draft.symptoms && 'symptoms',
  ].filter(Boolean)
}

// Safety looks at what the pain feels like and whether it changes how they move.
function missingPain({ painConcern, painDetails = {}, painMap = {} }) {
  if (typeof painConcern !== 'boolean') return ['pain']
  if (!painConcern) return []
  const areas = Object.keys(painMap).filter((area) => Number(painMap[area]) > 0)
  if (!areas.length) return ['painArea']
  return areas.every((area) => painDetails[area]?.painType && painDetails[area]?.movementEffect) ? [] : ['painDetails']
}

// Turns a few taps into the checkout the rest of the app reads.
export function toCheckout(draft, event) {
  const planned = Number(event.plannedMinutes ?? event.expectedDuration) || 0
  if (draft.amount === 'none') return {
    ...draft, actualMinutes: 0, cramping: false, difficulty: 0, heatSymptoms: [], movementChanged: false, newPain: false, painChange: 'Unchanged',
    painConcern: false, painDetails: {}, painMap: {}, participation: 'Did not participate', plannedMinutes: planned, postFatigue: null, postSoreness: null, sessionContent: [], sportWorkload: event.sportWorkload ?? {},
  }
  const actualMinutes = draft.amount === 'less' ? Number(draft.minutes) : planned
  const painMap = draft.painConcern ? draft.painMap : {}
  const details = Object.entries(draft.painConcern ? draft.painDetails ?? {} : {}).filter(([area]) => Number(painMap[area]) > 0)
  const trends = details.map(([, detail]) => detail.painTrend)
  const sportWorkload = draft.sportWorkload ?? event.sportWorkload ?? {}
  return {
    ...draft,
    actualMinutes,
    cramping: (draft.symptoms ?? []).includes(CRAMPS),
    heatSymptoms: (draft.symptoms ?? []).filter((symptom) => symptom !== CRAMPS),
    movementChanged: details.some(([, detail]) => /^(limits|i cannot)/i.test(detail.movementEffect ?? '')),
    // Pain they already had, and say hasn't got worse, isn't new.
    newPain: Boolean(draft.painConcern) && !(trends.length && trends.every((trend) => /^(unchanged|improving)$/i.test(trend ?? ''))),
    painChange: trends.includes('Worsening') ? 'Slightly worse' : trends.length && trends.every((trend) => trend === 'Improving') ? 'Improved' : 'Unchanged',
    painDetails: Object.fromEntries(details),
    painMap,
    postSoreArea: Number(draft.postSoreness) >= 3 ? draft.postSoreArea ?? null : null,
    participation: actualMinutes >= planned ? 'Full' : isCompetition(event) ? 'Partial' : 'Stopped early',
    plannedMinutes: planned,
    // Full contact takes longer to get over.
    sessionContent: sportWorkload.contact === 'Full' ? ['Full contact'] : [],
    sportWorkload,
  }
}

// A saved checkout, back as taps.
export function fromCheckout(checkout, event) {
  const planned = Number(event.plannedMinutes ?? event.expectedDuration) || 0
  const skipped = checkout.participation === 'Did not participate'
  const hurts = Object.values(checkout.painMap ?? {}).some((severity) => Number(severity) > 0)
  return {
    amount: skipped ? 'none' : Number(checkout.actualMinutes) === planned ? 'all' : 'less',
    difficulty: skipped ? null : checkout.difficulty,
    minutes: skipped ? '' : String(checkout.actualMinutes ?? ''),
    notes: checkout.notes ?? '',
    painConcern: skipped ? null : hurts,
    painDetails: checkout.painDetails ?? {},
    painMap: checkout.painMap ?? {},
    postFatigue: checkout.postFatigue ?? null,
    postSoreness: checkout.postSoreness ?? null,
    postSoreArea: checkout.postSoreArea ?? null,
    sportWorkload: checkout.sportWorkload ?? {},
    symptoms: skipped ? null : [...(checkout.heatSymptoms ?? []), ...(checkout.cramping ? [CRAMPS] : [])],
  }
}
