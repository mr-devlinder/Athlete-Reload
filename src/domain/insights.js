// Patterns: something that keeps happening to this athlete, right now. Only the last four
// weeks count, and a pattern goes away after two weeks without it.
import { isCompetition } from '../utils/events'
import { areaIdForReport, areaLabel, daysBetween, toDay } from './painTrail'

const VERSION = 'insights-3.0.0'

export const patternRules = { windowDays: 28, quietDays: 14, minimumDays: 3 }

const known = (value) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length

export function getAthleteInsights({ history = [], checkouts = [], painReports = [], today = toDay(new Date()) } = {}) {
  const recent = (entries) => entries.filter((entry) => {
    const age = entry.date ? daysBetween(entry.date, today) : -1
    return age >= 0 && age < patternRules.windowDays
  })
  const checkIns = recent(history).filter((entry) => entry.checkInType !== 'post_event')
  const sessions = recent(checkouts).filter((entry) => Number(entry.actualMinutes) > 0)

  return [
    ...findPain(recent(painReports), today),
    findIllness(checkIns),
    findTiredness(sessions),
    findSoreness(checkIns),
    findSleep(checkIns),
  ].filter((pattern) => pattern && daysBetween(pattern.windowEnd, today) < patternRules.quietDays)
    .slice(0, 3)
}

function pattern(id, kind, headline, entries, basis) {
  const days = [...new Set(entries.map((entry) => entry.date))].sort()
  return {
    basis,
    // The database column needs a share; the app only ever shows what it is based on.
    confidence: Math.min(0.95, 0.45 + entries.length / 30),
    headline,
    id,
    kind,
    sampleSize: entries.length,
    version: VERSION,
    windowEnd: days.at(-1),
    windowStart: days[0],
  }
}

function findPain(reports, today) {
  const areas = new Map()
  reports.filter((report) => Number(report.severity) > 0).forEach((report) => {
    const id = areaIdForReport(report)
    areas.set(id, [...(areas.get(id) ?? []), report])
  })
  return [...areas]
    .map(([id, entries]) => ({ days: new Set(entries.map((entry) => entry.date)).size, entries, id }))
    .filter(({ days, entries }) => days >= patternRules.minimumDays && daysBetween(entries.map((entry) => entry.date).sort().at(-1), today) < patternRules.quietDays)
    .sort((first, second) => second.days - first.days)
    .slice(0, 2)
    .map(({ days, entries, id }) => pattern(`recurring-pain-${id}`, 'Pain', `Your ${areaLabel(id).toLowerCase()} hurt on ${days} days in the last 4 weeks. Worth showing your trainer.`, entries, `From ${entries.length} pain logs`))
}

function findIllness(checkIns) {
  const sick = checkIns.filter((entry) => Number(entry.illnessSymptoms) > 0)
  const days = new Set(sick.map((entry) => entry.date)).size
  return days >= patternRules.minimumDays
    ? pattern('recurring-illness', 'Illness', `You felt sick on ${days} days in the last 4 weeks.`, sick, `From ${checkIns.length} check-ins`)
    : null
}

function findTiredness(sessions) {
  const drained = sessions.filter((entry) => Number(entry.difficulty) >= 8 && Number(entry.postFatigue) >= 4)
  if (drained.length < patternRules.minimumDays) return null
  const games = drained.filter((entry) => isCompetition({ type: entry.plannedType, title: entry.title })).length
  const which = games === drained.length ? 'games' : 'sessions'
  return pattern('high-effort-fatigue-response', 'Tiredness', `${drained.length} hard ${which} left you wiped out in the last 4 weeks.`, drained, `From ${sessions.length} checkouts`)
}

function findSoreness(checkIns) {
  const scored = checkIns.filter((entry) => known(entry.soreness)).sort((first, second) => second.date.localeCompare(first.date))
  if (scored.length < 8) return null
  const now = average(scored.slice(0, 4).map((entry) => Number(entry.soreness)))
  const before = average(scored.slice(4, 8).map((entry) => Number(entry.soreness)))
  return now - before >= 1
    ? pattern('recent-soreness-rise', 'Soreness', `You’ve been sorer lately: ${now.toFixed(1)} out of 5, up from ${before.toFixed(1)}.`, scored.slice(0, 8), 'From your last 8 check-ins')
    : null
}

function findSleep(checkIns) {
  const scored = checkIns.filter((entry) => known(entry.sleep) && known(entry.score))
  const short = scored.filter((entry) => Number(entry.sleep) < 7)
  const rested = scored.filter((entry) => Number(entry.sleep) >= 8)
  if (short.length < patternRules.minimumDays || rested.length < patternRules.minimumDays) return null
  const difference = average(rested.map((entry) => Number(entry.score))) - average(short.map((entry) => Number(entry.score)))
  return difference >= 8
    ? pattern('sleep-readiness-association', 'Sleep', `You’re about ${Math.round(difference)} points readier after 8 hours of sleep than after less than 7.`, [...short, ...rested], `From ${short.length + rested.length} check-ins`)
    : null
}
