// The chain: every upcoming event is scored again from what is known now, so a
// checkout changes everything that comes after it.
import { addDays, format } from 'date-fns'
import { createEmptyPainMap } from '../../data/bodyPainMap'
import { areaIdForReport, compareReports } from '../../domain/painTrail'
import { getTurnaround } from '../../domain/readiness/turnaround'
import { chain as config, training } from '../../domain/readiness/weights'
import { pastEvent } from '../../domain/voice/words'
import { isEventActionable, parseEventDateTime } from '../../utils/events'
import { getBodyFreshness } from '../../domain/readiness/readinessScore'
import { getRecommendation } from '../../utils/readiness'
import { applyPainMapToCheckIn } from './checkIn'
import { getReadinessContext } from './readiness'
import { getSessionFromEvent } from './schedule'

const DAY = 86_400_000
const answerKeys = ['energy', 'fatigue', 'soreness', 'soreArea', 'stress', 'sleep', 'sleepQuality', 'legHeaviness', 'illnessSymptoms', 'painMap', 'painDetails', 'hurtsWhen', 'injuryType', 'painType', 'painTrend', 'affectedMovement']

// A map of event id to its readiness, the change a recent session made, and any short turnaround.
export function getEventChain(data, now = new Date()) {
  const { checkouts = [], schedule = [] } = data
  const lastDay = format(addDays(now, config.daysAhead), 'yyyy-MM-dd')
  // What the score would be without the last day's sessions, to say what they changed.
  const recent = checkouts.filter((entry) => {
    const event = schedule.find((item) => item.id === entry.eventId)
    const start = event && parseEventDateTime(event)
    return start && now - start < DAY && entry.participation !== 'Did not participate'
  })
  const earlier = checkouts.filter((entry) => !recent.includes(entry))

  return new Map(schedule
    .filter((event) => isEventActionable(event) && event.date <= lastDay && parseEventDateTime(event) > now
      && !checkouts.some((entry) => entry.eventId === event.id))
    .map((event) => {
      const readiness = scoreEvent(event, { ...data, now })
      return [event.id, {
        ...readiness,
        change: readiness && recent.length ? describeChange(readiness, scoreEvent(event, { ...data, checkouts: earlier, now }, true), recent, schedule, now) : '',
        turnaround: getTurnaround(event, schedule, checkouts),
      }]
    }))
}

// Null when nothing is known about the athlete around this event.
function scoreEvent(event, data, always = false) {
  const { checkouts = [], history = [], painReports = [], schedule = [] } = data
  const start = parseEventDateTime(event)
  const checkIns = history
    .filter((entry) => entry.date === event.date && entry.checkInType !== 'post_event')
    .sort((first, second) => String(second.createdAt ?? '').localeCompare(String(first.createdAt ?? '')))
  const own = checkIns.find((entry) => entry.eventId === event.id)
  const source = own ?? checkIns[0]
  const answers = Object.fromEntries(answerKeys.map((key) => [key, source?.[key] ?? null]))
  // How ready they feel is about one event, so it isn't passed on to another.
  answers.ready = own?.ready ?? null
  // Sleep is one answer for the whole day.
  const slept = checkIns.find((entry) => entry.sleep != null)
  answers.sleep ??= slept?.sleep ?? null
  answers.sleepQuality ??= slept?.sleepQuality ?? null
  answers.painMap ??= carriedPain(painReports, event.date)
  answers.painDetails ??= {}

  // How they felt leaving a later session is newer than how they felt before it.
  const after = checkouts
    .filter((entry) => entry.date === event.date && String(entry.createdAt ?? '') > String(source?.createdAt ?? ''))
    .sort((first, second) => String(second.createdAt ?? '').localeCompare(String(first.createdAt ?? '')))[0]
  if (after) {
    answers.fatigue = after.postFatigue ?? answers.fatigue
    answers.soreness = after.postSoreness ?? answers.soreness
    if (after.postSoreness != null) answers.soreArea = after.postSoreArea ?? null
    const reported = Object.entries(after.painMap ?? {}).filter(([, severity]) => Number(severity) > 0)
    answers.painMap = { ...answers.painMap, ...Object.fromEntries(reported) }
    answers.painDetails = { ...answers.painDetails, ...after.painDetails }
  }

  // Pain logged on the Body tab since then is newer still.
  const answeredAt = Math.max(...[source, after].map((entry) => Date.parse(entry?.createdAt ?? '') || 0))
  painReports
    .filter((report) => report.sourceType === 'manual' && report.date === event.date && Date.parse(report.createdAt ?? '') > answeredAt)
    .sort(compareReports)
    .forEach((report) => { answers.painMap = { ...answers.painMap, [areaIdForReport(report)]: Number(report.severity) || 0 } })

  const trained = checkouts.some((entry) => {
    const age = start - new Date(`${entry.date}T12:00:00`)
    return age > -DAY && age < training.lookbackDays * DAY
  })
  if (!always && !source && !trained && !Object.values(answers.painMap).some((value) => Number(value) > 0)) return null

  const input = applyPainMapToCheckIn({
    ...answers,
    checkInType: 'pre_event',
    eventDate: event.date,
    eventId: event.id,
    eventTime: event.time,
    hydration: 'Unknown',
    painMap: { ...createEmptyPainMap(), ...answers.painMap },
    session: getSessionFromEvent(event),
  })
  const context = getReadinessContext({ ...data, event, schedule })
  const plan = getRecommendation(input, context)
  return { body: getBodyFreshness({ ...context, checkIn: input }), checkedIn: Boolean(own), plan, sleep: answers.sleep }
}

// The latest report for each area in the last few days, unless it has cleared since.
function carriedPain(reports, date) {
  const end = new Date(`${date}T12:00:00`)
  const latest = new Map()
  reports
    .filter((report) => {
      const age = end - new Date(`${report.date}T12:00:00`)
      return age >= 0 && age <= config.carryPainDays * DAY
    })
    .sort(compareReports)
    .forEach((report) => latest.set(areaIdForReport(report), Number(report.severity) || 0))
  return Object.fromEntries([...latest].filter(([, severity]) => severity > 0))
}

function describeChange(readiness, without, recent, schedule, now) {
  const lost = without.plan.score - readiness.plan.score
  if (lost < config.noticeablePoints) return ''
  const events = recent.map((entry) => schedule.find((item) => item.id === entry.eventId))
  const name = events.length > 1 ? `Your last ${events.length} sessions` : pastEvent(events[0], parseEventDateTime(events[0]), now)
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} took ${lost} points off`
}

// One line for a schedule row: "Mostly ready", "Mostly ready so far".
export function readinessLine(item) {
  if (!item?.plan) return ''
  if (item.plan.override) return item.plan.label
  return item.checkedIn ? item.plan.label : `${item.plan.label} so far`
}
