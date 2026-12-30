// How ready the athlete is for one event, at the time it starts. Pure: everything it
// knows comes in as arguments. A missing answer never moves the score, it only lowers
// how sure the result is.
import * as weights from './weights'

const HOUR = 3_600_000
const DAY = 24 * HOUR

export const GET_HELP_MESSAGE = 'Get help now. Tell a coach, athletic trainer, parent or other adult right away. Call emergency services if it is severe or getting worse.'
export const HEAD_MESSAGE = 'Tell your trainer or a parent before you play.'

const lowerAreas = /hip|quad|hamstring|knee|calf|ankle|foot/
const upperAreas = /shoulder|arm|hand/

export function scoreReadiness(input = {}) {
  const context = prepare(input)
  const groups = [
    scoreTraining(context),
    scoreFeel(context),
    scorePain(context),
    scoreIllness(context),
    scoreSleep(context),
    scoreMuscles(context),
    scoreFuel(context),
  ].map((group) => ({ ...group, points: round(clamp(group.points, 0, weights.limits[group.id])) }))

  const lost = sum(groups.map((group) => group.points))
  const physical = sum(groups.filter((group) => ['training', 'sleep', 'muscles'].includes(group.id)).map((group) => group.points))
  const recovered = Math.min(physical, sum(givenBack(context).map((item) => item.points)))
  const score = Math.round(clamp(100 - lost + recovered, 0, 100))
  const band = weights.bands.find((item) => score >= item.min)
  const reasons = groups
    .filter((group) => group.points >= 3 && group.reason)
    .sort((first, second) => second.points - first.points)
    .slice(0, 3)
  const override = needsHelpNow(context)
  const missing = whatIsMissing(context)

  return {
    certainty: missing.length > 1 ? 'Less certain' : 'Fairly sure',
    ask: missing[0]?.ask ?? '',
    groups,
    headNote: override ? '' : headNote(context),
    helps: override ? [] : [...new Set(reasons.map((reason) => reason.help(context)))],
    missing: missing.map((item) => item.id),
    override,
    reasons: reasons.map((reason) => reason.reason),
    recovered: round(recovered),
    score,
    tone: override ? 'danger' : band.tone,
    version: weights.READINESS_VERSION,
    words: override ? 'Get help now' : band.words,
  }
}

function prepare({ checkIn = {}, checkouts = [], event = null, history = [], now = new Date(), nutrition = {}, painIssues = [], painReports = [], routineCompletions = [], naps = [], sport = 'Other' }) {
  const at = toDate(event?.date, event?.time) ?? now
  const date = event?.date ?? isoDate(at)
  const sessions = checkouts
    .map((entry) => ({ ...entry, endedAt: sessionEnd(entry), load: Number(entry.actualMinutes ?? 0) * Number(entry.difficulty ?? 0) }))
    .filter((entry) => entry.endedAt && entry.endedAt <= at && at - entry.endedAt < weights.training.usualWindowDays * DAY)
  // Earlier nights and usual answers come from before the event's day, one per day.
  const pastDays = uniqueByDate(history.filter((entry) => entry.date && entry.date < date && entry.checkInType !== 'post_event'))
  return { at, checkIn, date, event, history, naps, now, nutrition, painIssues, painReports, pastDays, routineCompletions, sessions, sport }
}

function scoreTraining({ at, date, event, sessions }) {
  const config = weights.training
  const loads = sessions.map((entry) => entry.load).filter((load) => load > 0)
  const usual = loads.length >= config.sessionsForUsual ? median(loads) : config.defaultUsualLoad
  const parts = sessions
    .filter((entry) => entry.load > 0 && at - entry.endedAt < config.lookbackDays * DAY)
    .map((entry) => {
      const hard = /game|match|tournament|sprint|contact|scrimmage/i.test(`${entry.plannedType} ${entry.title} ${(entry.sessionContent ?? []).join(' ')}`)
      const hours = (at - entry.endedAt) / HOUR
      const sameDay = isoDate(entry.endedAt) === date ? config.sameDayBoost : 1
      const points = config.pointsPerUsualSession * (entry.load / usual) * 0.5 ** (hours / (hard ? config.hardHalfLifeHours : config.halfLifeHours)) * sameDay
      return { entry, hard, hours, points }
    })
    .sort((first, second) => second.points - first.points)
  const top = parts[0]
  return {
    id: 'training',
    points: sum(parts.map((part) => part.points)) * demand(event),
    reason: top ? `${top.hard ? 'Hard session' : 'Training'} ${ago(top.hours)}` : '',
    help: () => 'Eat and drink now, and keep the warm-up easy.',
  }
}

function scoreFeel({ checkIn, pastDays }) {
  const config = weights.feel
  const usual = (key, fallback, low, high) => {
    const values = pastDays.map((entry) => entry[key]).filter(isKnown).map(Number)
    return values.length >= config.sessionsForNormal ? clamp(median(values), low, high) : fallback
  }
  const parts = [
    { label: 'You said you do not feel ready', points: isKnown(checkIn.ready) ? (5 - checkIn.ready) * config.perReadyPoint : 0 },
    { label: 'Low energy', points: isKnown(checkIn.energy) ? (usual('energy', 4, 3, 4) - checkIn.energy) * config.perEnergyPoint : 0 },
    { label: 'Feeling tired', points: isKnown(checkIn.fatigue) ? (checkIn.fatigue - usual('fatigue', 1, 1, 2)) * config.perFatiguePoint : 0 },
    { label: 'Stressed', points: isKnown(checkIn.stress) ? (checkIn.stress - 2) * config.perStressPoint : 0 },
  ].map((part) => ({ ...part, points: Math.max(0, part.points) }))
  const top = parts.slice().sort((first, second) => second.points - first.points)[0]
  return { id: 'feel', points: sum(parts.map((part) => part.points)), reason: top.points ? top.label : '', help: () => 'Take a few quiet minutes before you start.' }
}

function scorePain(context) {
  const config = weights.pain
  const areas = currentPain(context).map((area) => {
    const days = painDays(context, area.id)
    const trend = area.trend ?? context.painIssues.find((issue) => sameArea(issue, area.id))?.severityTrend
    const extraDays = clamp(days.size - config.freeDays, 0, config.maxExtraDays)
    let points = area.severity * config.perSeverityPoint + extraDays * config.perExtraDay
    if (/wors/i.test(trend ?? '')) points += config.worsening
    if (/improv|better/i.test(trend ?? '')) points += config.improving
    if (area.movement === 'Limits how I move') points += config.limitsMovement
    if (area.movement === 'I cannot perform the movement') points += config.cannotMove
    return { ...area, days: days.size, points: points * bodyUse(context, area.id) }
  }).sort((first, second) => second.points - first.points)
  const [top, ...others] = areas
  const name = top ? areaName(top.id) : ''
  return {
    id: 'pain',
    points: top ? top.points + sum(others.map((area) => area.points)) * config.otherAreasShare : 0,
    reason: !top ? '' : top.days > config.freeDays ? `${name}: ${top.days} of the last ${config.windowDays} days` : `${name} pain`,
    help: () => `Tell your coach or trainer about your ${name.toLowerCase()}.`,
  }
}

function scoreIllness({ checkIn }) {
  const level = isKnown(checkIn.illnessSymptoms) ? Number(checkIn.illnessSymptoms) : 0
  return { id: 'illness', points: level * weights.illness.perPoint, reason: level ? 'Feeling sick' : '', help: () => 'Tell a coach or parent you are not well.' }
}

function scoreSleep({ checkIn, pastDays }) {
  const config = weights.sleep
  const nights = pastDays.map((entry) => entry.sleep).filter(isKnown).map(Number)
  const need = nights.length >= config.nightsForNormal ? clamp(median(nights), config.leastNeed, config.need) : config.need
  const hours = isKnown(checkIn.sleep) ? Number(checkIn.sleep) : null
  const lastNight = hours === null ? 0 : Math.max(0, need - hours) * config.perHourShort
  const quality = isKnown(checkIn.sleepQuality) ? Math.max(0, config.goodQuality - checkIn.sleepQuality) * config.perQualityPointUnder : 0
  const recent = nights.slice(0, config.recentNights)
  const owed = recent.length ? (sum(recent.map((night) => Math.max(0, need - night))) / recent.length) * config.perHourShortRecently : 0
  const reason = lastNight >= 3 ? `Short sleep (${hours} hr)` : quality ? 'Poor sleep' : owed ? 'Several short nights' : ''
  return {
    id: 'sleep',
    points: lastNight + quality + owed,
    reason,
    help: ({ at, now }) => (at - now >= 2 * HOUR ? 'Nap for 30 to 60 minutes, ending an hour or more before.' : 'Get to bed on time tonight.'),
  }
}

function scoreMuscles(context) {
  const config = weights.muscles
  const { checkIn, event } = context
  const sore = isKnown(checkIn.soreness) ? Math.max(0, checkIn.soreness - 1) * config.perSorenessPoint : 0
  const heavy = isKnown(checkIn.legHeaviness) ? Math.max(0, checkIn.legHeaviness - 1) * config.perHeavyPoint * bodyUse(context, 'knee') : 0
  return {
    id: 'muscles',
    points: (sore + heavy) * demand(event),
    reason: heavy > sore ? 'Heavy legs' : sore ? 'Sore muscles' : '',
    help: () => 'Take longer over your warm-up.',
  }
}

// Only counts what was logged: an empty food log means unknown, not unfed.
function scoreFuel({ date, now, nutrition, sessions }) {
  const config = weights.fuel
  const entries = nutrition.entries ?? []
  const waterMl = Number(nutrition.hydrationMl) || 0
  const help = () => 'Eat a familiar meal and drink some water.'
  if (date !== isoDate(now)) return { id: 'fuel', points: 0, reason: '', help }

  const hour = now.getHours() + now.getMinutes() / 60
  const dayShare = clamp((hour - config.dayStartsAt) / (config.dayEndsAt - config.dayStartsAt), 0, 1)
  const short = (logged, target) => {
    if (!logged || !target || !dayShare) return 0
    const ratio = logged / (target * dayShare)
    return ratio >= config.enough ? 0 : 1 - ratio / config.enough
  }
  const calories = sum(entries.map((entry) => Number(entry.calories) || 0))
  const last = sessions.filter((entry) => isoDate(entry.endedAt) === date).sort((first, second) => second.endedAt - first.endedAt)[0]
  const notRefueled = last && entries.length && now - last.endedAt > HOUR && !loggedSince(entries, last.endedAt, now)
  // Starting a log after training tells us nothing about intake before it.
  const beganAfter = (logs) => last && logs?.length && logs.every((item) => new Date(item.loggedAt) >= last.endedAt)
  const foodShort = beganAfter(entries) ? 0 : short(calories, nutrition.calorieTarget)
  const waterShort = beganAfter(nutrition.waterEntries) ? 0 : short(waterMl, nutrition.waterTargetMl)
  const points = foodShort * config.food + waterShort * config.water + (notRefueled ? config.notRefueled : 0)
  return { id: 'fuel', points, reason: notRefueled ? 'No food logged since your last session' : 'Not much food or water logged today', help }
}

function givenBack({ at, date, naps, nutrition, routineCompletions, sessions }) {
  const config = weights.recovery
  const last = sessions.slice().sort((first, second) => second.endedAt - first.endedAt)[0]
  const items = []
  const nap = naps.find((item) => isoDate(new Date(item.endedAt)) === date && at - new Date(item.endedAt) >= 0)
  if (nap) {
    const good = nap.minutes >= 30 && nap.minutes < 60 && at - new Date(nap.endedAt) >= HOUR
    items.push({ id: 'nap', points: good ? config.nap : config.shortNap })
  }
  if (last && isoDate(last.endedAt) === date) {
    // Partial water credit never stacks with a full refuel.
    if (loggedSince(nutrition.entries, last.endedAt, at)) items.push({ id: 'refuel', points: config.refuel })
    else if (loggedSince(nutrition.waterEntries, last.endedAt, at)) items.push({ id: 'water', points: config.waterOnly })
  }
  if (last && routineCompletions.some((item) => new Date(item.completedAt) >= last.endedAt && new Date(item.completedAt) <= at)) items.push({ id: 'routine', points: config.routine })
  return items
}

function needsHelpNow({ at, checkIn, sessions }) {
  const details = Object.entries(checkIn.painDetails ?? {})
  const painful = (id) => Number(checkIn.painMap?.[id]) > 0
  const fromCheckIn = painful('chest')
    || details.some(([area, detail]) => painful(area) && (detail.injuryType === 'Concussion concern' || detail.hurtsWhen === 'Breathing' || (area === 'head' && detail.injuryType === 'Impact bruise')))
  return fromCheckIn || sessions.some((entry) => at - entry.endedAt < DAY
    && (entry.heatSymptoms ?? []).some((symptom) => ['Chest pain', 'Fainted', 'Unusual shortness of breath'].includes(symptom)))
}

function headNote({ at, checkIn, sessions }) {
  const head = Number(checkIn.painMap?.head) > 0
    || Object.values(checkIn.painDetails ?? {}).some((detail) => detail.painType === 'Headache / dizziness')
    || sessions.some((entry) => at - entry.endedAt < DAY && (entry.heatSymptoms ?? []).some((symptom) => ['Headache', 'Dizziness'].includes(symptom)))
  return head ? HEAD_MESSAGE : ''
}

function whatIsMissing({ at, checkIn, history, nutrition, sessions }) {
  const missing = []
  if (!isKnown(checkIn.sleep)) missing.push({ id: 'sleep', ask: 'How long did you sleep?' })
  if (!isKnown(checkIn.energy) && !isKnown(checkIn.ready)) missing.push({ id: 'feel', ask: 'How is your energy?' })
  if (!isKnown(checkIn.soreness)) missing.push({ id: 'muscles', ask: 'How sore are you?' })
  const unchecked = history.find((entry) => {
    const start = toDate(entry.date, entry.eventTime)
    return entry.eventId && start && at - start > 2 * HOUR && at - start < 2 * DAY && !sessions.some((session) => session.eventId === entry.eventId)
  })
  if (unchecked) missing.push({ id: 'checkout', ask: `Check out of ${unchecked.eventTitle ?? 'your last session'}.` })
  if (!(nutrition.entries ?? []).length) missing.push({ id: 'fuel', ask: 'Log what you have eaten.' })
  return missing
}

// Today's check-in first; areas it did not mention are not carried over from older days.
function currentPain({ checkIn, date, painReports }) {
  if (checkIn.painMap) {
    return Object.entries(checkIn.painMap)
      .filter(([, severity]) => Number(severity) > 0)
      .map(([id, severity]) => ({ id, severity: Number(severity), trend: checkIn.painDetails?.[id]?.painTrend, movement: checkIn.painDetails?.[id]?.movementEffect }))
  }
  return painReports
    .filter((report) => report.date === date && Number(report.severity) > 0)
    .map((report) => ({ id: areaId(report), severity: Number(report.severity), trend: report.trend }))
}

function painDays({ date, painReports }, id) {
  const end = new Date(`${date}T12:00:00`)
  const days = new Set([date])
  painReports.forEach((report) => {
    const age = (end - new Date(`${report.date}T12:00:00`)) / DAY
    if (Number(report.severity) > 0 && sameArea(report, id) && age >= 0 && age < weights.pain.windowDays) days.add(report.date)
  })
  return days
}

function areaId({ bodyPart, side }) {
  const part = String(bodyPart ?? '').toLowerCase().replace(/^(left|right) /, '').replace(/ /g, '-')
  return side === 'left' || side === 'right' ? `${side}-${part}` : part
}

const sameArea = (report, id) => areaId(report) === id

function areaName(id) {
  const words = id.replace(/-/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

// How much this event leans on a body part: 1 is fully.
function bodyUse({ event, sport }, area) {
  const text = `${event?.title ?? ''} ${event?.type ?? ''} ${event?.eventSubtype ?? ''} ${event?.positionOrEvent ?? ''}`.toLowerCase()
  const lower = lowerAreas.test(area)
  const upper = upperAreas.test(area)
  if (!lower && !upper) return 1
  if (/upper|bench|arm day/.test(text)) return upper ? 1 : 0.25
  if (/lower|leg day|squat|run|ride|bike|cycl|hike|sprint/.test(text)) return lower ? 1 : 0.25
  if (/swim/.test(text) || sport === 'Swimming') return upper ? 1 : 0.6
  if (['Baseball', 'Football', 'Volleyball', 'Wrestling', 'Weight training'].includes(sport) || /gym|strength|lift/.test(text)) return 1
  return lower ? 1 : 0.5
}

function demand(event) {
  if (!event) return weights.eventDemand.Medium
  const text = `${event.type ?? ''} ${event.title ?? ''}`
  if (/game|match|tournament|meet|race/i.test(text)) return weights.eventDemand.game
  if (/recovery|easy|walk|mobility/i.test(text)) return weights.eventDemand.easy
  return weights.eventDemand[event.load] ?? weights.eventDemand.Medium
}

function sessionEnd(entry) {
  if (entry.endedAt) return new Date(entry.endedAt)
  const start = toDate(entry.date, entry.eventTime)
  if (start) return new Date(start.getTime() + Number(entry.actualMinutes ?? 0) * 60_000)
  return toDate(entry.date, '18:00')
}

function loggedSince(entries, start, end) {
  return entries?.some((entry) => new Date(entry.loggedAt) >= start && new Date(entry.loggedAt) <= end)
}

function toDate(date, time) {
  if (!date || !/^\d{1,2}:\d{2}/.test(time ?? '')) return null
  const value = new Date(`${date}T${time.padStart(5, '0').slice(0, 5)}:00`)
  return Number.isNaN(value.getTime()) ? null : value
}

function isoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function uniqueByDate(entries) {
  const byDate = new Map()
  entries.forEach((entry) => { if (!byDate.has(entry.date)) byDate.set(entry.date, entry) })
  return [...byDate.values()].sort((first, second) => second.date.localeCompare(first.date))
}

function ago(hours) {
  if (hours < 1.5) return 'just before this'
  if (hours < 20) return `${Math.round(hours)} hours earlier`
  if (hours < 40) return 'the day before'
  return `${Math.round(hours / 24)} days before`
}

function median(values) {
  const ordered = values.slice().sort((first, second) => first - second)
  const middle = Math.floor(ordered.length / 2)
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2
}

const isKnown = (value) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value))
const sum = (values) => values.reduce((total, value) => total + value, 0)
const round = (value) => Math.round(value * 10) / 10
