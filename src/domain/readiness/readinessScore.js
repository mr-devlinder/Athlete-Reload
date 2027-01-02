// How ready the athlete is for one event, at the time it starts. Pure: everything it
// knows comes in as arguments. A missing answer never moves the score, it only lowers
// how sure the result is.
import { getUsualMinutes } from '../../data/sports'
import { isCompetition, isEventActionable } from '../../utils/events'
import { reasonLabel } from '../voice/plan'
import { theEvent } from '../voice/words'
import { GET_HELP, HEAD_NOTE } from '../voice/safety'
import { areaLabel, areaIdForReport } from '../painTrail'
import { getBodyUse } from './bodyUse'
import * as weights from './weights'

const HOUR = 3_600_000
const DAY = 24 * HOUR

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
    .filter((group) => group.points >= 3 && group.fact)
    .sort((first, second) => second.points - first.points)
    .slice(0, 3)
  const override = needsHelpNow(context)
  const missing = whatIsMissing(context)

  return {
    certainty: missing.length > 1 ? 'Less certain' : 'Fairly sure',
    ask: missing[0]?.ask ?? '',
    groups,
    facts: reasons.map((group) => group.fact),
    headNote: override ? '' : headNote(context),
    missing: missing.map((item) => item.id),
    override,
    reasons: reasons.map((group) => reasonLabel(group.fact)),
    recovered: round(recovered),
    score,
    tone: override ? 'danger' : band.tone,
    version: weights.READINESS_VERSION,
    words: override ? GET_HELP.title : band.words,
  }
}

// How fresh the upper body and legs will be when the event starts (now, without one).
// Takes what scoreReadiness takes.
export function getBodyFreshness(input = {}) {
  const context = prepare(input)
  const config = weights.body
  const sessions = tiringSessions(context)
  const pain = currentPain(context)
  const { checkIn } = context
  const where = soreArea(checkIn)
  const fresh = (part, areas) => {
    const lost = sum(sessions.map((session) => session.points * carried(session.use[part])))
      + (!where || where === part ? sorePoints(checkIn) : 0)
      + sum(pain.filter((area) => areas.test(area.id)).map((area) => area.severity * weights.pain.perSeverityPoint))
    const value = Math.round(clamp(100 - lost * config.perPointOfFresh, 0, 100))
    const causes = [
      ...sessions.filter((session) => session.points * carried(session.use[part]) >= 3).sort((first, second) => second.points - first.points).slice(0, 2)
        .map(({ entry, hours }) => `${reasonLabel({ event: entry.event ?? { title: entry.title, type: entry.plannedType }, hours, kind: 'training' })}${entry.actualMinutes ? `, ${entry.actualMinutes} minutes` : ''}`),
      ...((!where || where === part) && checkIn.soreness >= 3 ? [`Sore ${checkIn.soreness} out of 5`] : []),
      ...pain.filter((area) => areas.test(area.id)).map((area) => `${areaLabel(area.id)} ${area.severity} out of 10`),
    ]
    return { causes, word: value >= config.freshAt ? 'Fresh' : value >= config.tiredAt ? 'Tired' : 'Worn', value }
  }
  return { upper: fresh('upper', upperAreas), legs: fresh('legs', lowerAreas) }
}

function prepare({ checkIn = {}, checkouts = [], event = null, history = [], now = new Date(), nutrition = {}, painIssues = [], painReports = [], routineCompletions = [], schedule = [], sport = 'Other' }) {
  const at = toDate(event?.date, event?.time) ?? now
  const date = event?.date ?? isoDate(at)
  const sessions = checkouts
    .map((entry) => ({ ...entry, endedAt: sessionEnd(entry), load: Number(entry.actualMinutes ?? 0) * Number(entry.difficulty ?? 0) }))
    .filter((entry) => entry.endedAt && entry.endedAt <= at && at - entry.endedAt < weights.training.usualWindowDays * DAY)
  // Earlier nights and usual answers come from before the event's day, one per day.
  const pastDays = uniqueByDate(history.filter((entry) => entry.date && entry.date < date && entry.checkInType !== 'post_event'))
  return { at, checkIn, date, event, history, now, nutrition, painIssues, painReports, pastDays, routineCompletions, schedule, sessions, sport, use: getBodyUse(event, sport) }
}

// How tiring each recent session still is, and what it worked.
function tiringSessions({ at, date, schedule, sessions, sport }) {
  const config = weights.training
  const usual = usualLoad(sessions, schedule)
  return sessions
    .filter((entry) => entry.load > 0 && at - entry.endedAt < config.lookbackDays * DAY)
    .map((entry) => {
      const hard = isCompetition({ type: entry.plannedType, title: entry.title }) || /sprint|contact|scrimmage|sparring/i.test(`${entry.plannedType} ${entry.title} ${entry.event?.eventSubtype ?? ''} ${(entry.sessionContent ?? []).join(' ')}`)
      const hours = (at - entry.endedAt) / HOUR
      const sameDay = isoDate(entry.endedAt) === date ? config.sameDayBoost : 1
      const points = config.pointsPerUsualSession * (entry.load / usual) * 0.5 ** (hours / (hard ? config.hardHalfLifeHours : config.halfLifeHours)) * sameDay
      const use = getBodyUse(entry.event ?? { title: entry.title, type: entry.plannedType }, sport)
      return { entry, hard, hours, points, use }
    })
}

// Real checkouts say what's usual for this athlete. Until then, their schedule does.
function usualLoad(sessions, schedule) {
  const config = weights.training
  const loads = sessions.map((entry) => entry.load).filter((load) => load > 0)
  if (loads.length >= config.sessionsForUsual) return median(loads)
  const planned = schedule.filter(isEventActionable).map((event) => Number(event.plannedMinutes ?? event.expectedDuration)).filter((minutes) => minutes > 0)
  return planned.length ? Math.max(config.defaultUsualLoad, median(planned) * config.usualEffort) : config.defaultUsualLoad
}

// The whole body always feels some of it. The rest only if the two use the same parts.
const carried = (overlap) => weights.body.carry + (1 - weights.body.carry) * overlap

function scoreTraining(context) {
  const { event, use } = context
  const parts = tiringSessions(context)
    .map((part) => ({ ...part, points: part.points * carried((Math.min(part.use.legs, use.legs) + Math.min(part.use.upper, use.upper)) / (use.legs + use.upper)) }))
    .sort((first, second) => second.points - first.points)
  const top = parts[0]
  return {
    id: 'training',
    points: sum(parts.map((part) => part.points)) * demand(event),
    fact: top ? {
      at: top.entry.endedAt,
      difficulty: Number(top.entry.difficulty) || null,
      event: top.entry.event ?? { title: top.entry.title, type: top.entry.plannedType },
      hours: top.hours,
      inLegs: top.use.legs >= 0.5,
      kind: 'training',
      minutes: Number(top.entry.actualMinutes) || null,
    } : null,
  }
}

function scoreFeel({ checkIn, pastDays }) {
  const config = weights.feel
  const usual = (key, fallback, low, high) => {
    const values = pastDays.map((entry) => entry[key]).filter(isKnown).map(Number)
    return values.length >= config.sessionsForNormal ? clamp(median(values), low, high) : fallback
  }
  const parts = [
    { answer: 'ready', points: isKnown(checkIn.ready) ? (4 - checkIn.ready) * config.perReadyPoint : 0 },
    { answer: 'energy', points: isKnown(checkIn.energy) ? (usual('energy', 4, 3, 4) - checkIn.energy) * config.perEnergyPoint : 0 },
    { answer: 'fatigue', points: isKnown(checkIn.fatigue) ? (checkIn.fatigue - usual('fatigue', 1, 1, 2)) * config.perFatiguePoint : 0 },
    { answer: 'stress', points: isKnown(checkIn.stress) ? (checkIn.stress - 2) * config.perStressPoint : 0 },
  ].map((part) => ({ ...part, points: Math.max(0, part.points) }))
  const top = parts.slice().sort((first, second) => second.points - first.points)[0]
  return { id: 'feel', points: sum(parts.map((part) => part.points)), fact: top.points ? { answer: top.answer, kind: 'feel', value: Number(checkIn[top.answer]) } : null }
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
    return { ...area, days: days.size, points: points * painShare(context.use, area.id) }
  }).sort((first, second) => second.points - first.points)
  const [top, ...others] = areas
  return {
    id: 'pain',
    points: top ? top.points + sum(others.map((area) => area.points)) * config.otherAreasShare : 0,
    fact: top ? { area: areaLabel(top.id).toLowerCase(), days: top.days, kind: 'pain', severity: top.severity, windowDays: config.windowDays } : null,
  }
}

function scoreIllness({ checkIn }) {
  const level = isKnown(checkIn.illnessSymptoms) ? Number(checkIn.illnessSymptoms) : 0
  return { id: 'illness', points: level * weights.illness.perPoint, fact: level ? { kind: 'illness', level } : null }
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
  const fact = lastNight >= 3 ? { hours, kind: 'sleep' } : quality ? { kind: 'sleep' } : owed ? { kind: 'sleep', owed: true } : null
  return {
    id: 'sleep',
    points: lastNight + quality + owed,
    fact,
  }
}

// Where they're sore is only asked when it's bad enough to matter.
const soreArea = (checkIn) => (Number(checkIn.soreness) >= 3 && ['legs', 'upper'].includes(checkIn.soreArea) ? checkIn.soreArea : null)
const sorePoints = (checkIn) => (isKnown(checkIn.soreness) ? Math.max(0, checkIn.soreness - 1) * weights.muscles.perSorenessPoint : 0)

function scoreMuscles({ checkIn, event, use }) {
  const where = soreArea(checkIn)
  const sore = sorePoints(checkIn) * (where ? carried(use[where]) : 1)
  const heavy = isKnown(checkIn.legHeaviness) ? Math.max(0, checkIn.legHeaviness - 1) * weights.muscles.perHeavyPoint * painShare(use, 'knee') : 0
  // Sore legs still count a little before an upper body session, but aren't worth bringing up.
  const mention = !where || use[where] >= 0.5
  return {
    id: 'muscles',
    points: (sore + heavy) * demand(event),
    fact: heavy > sore ? { heavy: true, kind: 'muscles', value: Number(checkIn.legHeaviness) } : sore && mention ? { kind: 'muscles', value: Number(checkIn.soreness) } : null,
  }
}

// Only counts what was logged: an empty food log means unknown, not unfed.
function scoreFuel({ date, event, now, nutrition, sessions, sport }) {
  const config = weights.fuel
  const entries = nutrition.entries ?? []
  const waterMl = Number(nutrition.hydrationMl) || 0
  if (date !== isoDate(now)) return { id: 'fuel', points: 0, fact: null }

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
  const points = (foodShort * config.food + waterShort * config.water) * stake(event, sport) + (notRefueled ? config.notRefueled : 0)
  const fact = { kind: 'fuel', ...(notRefueled ? { sinceSession: true } : foodShort ? { calories } : {}) }
  return { id: 'fuel', points, fact: points ? fact : null }
}

function givenBack({ at, date, nutrition, routineCompletions, sessions }) {
  const config = weights.recovery
  const last = sessions.slice().sort((first, second) => second.endedAt - first.endedAt)[0]
  const items = []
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
  return head ? HEAD_NOTE : ''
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
  if (unchecked) missing.push({ id: 'checkout', ask: `Check out of ${theEvent({ type: unchecked.eventTitle ?? unchecked.session })}.` })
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
    .map((report) => ({ id: areaIdForReport(report), severity: Number(report.severity), trend: report.trend }))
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

const sameArea = (report, id) => areaIdForReport(report) === id

// How much a sore spot matters for this event: 1 is fully. Never nothing, since it still hurts.
function painShare(use, area) {
  const part = lowerAreas.test(area) ? 'legs' : upperAreas.test(area) ? 'upper' : null
  return part ? Math.max(0.25, use[part]) : 1
}

// How much it matters to start this one well fed.
function stake(event, sport) {
  const config = weights.fuel
  if (!event || isCompetition(event)) return 1
  const minutes = Number(event.plannedMinutes ?? event.expectedDuration) || getUsualMinutes(event.activityKey || sport, event.type)
  return clamp(minutes / config.fullMinutes, config.leastStake, 1) * (demand(event) === weights.eventDemand.easy ? config.easyStake : 1)
}

function demand(event) {
  if (!event) return weights.eventDemand.Medium
  const text = `${event.type ?? ''} ${event.title ?? ''} ${event.eventSubtype ?? ''}`
  if (isCompetition(event)) return weights.eventDemand.game
  if (/recovery|easy|light|walk|mobility/i.test(text)) return weights.eventDemand.easy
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

function median(values) {
  const ordered = values.slice().sort((first, second) => first - second)
  const middle = Math.floor(ordered.length / 2)
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2
}

const isKnown = (value) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value))
const sum = (values) => values.reduce((total, value) => total + value, 0)
const round = (value) => Math.round(value * 10) / 10
