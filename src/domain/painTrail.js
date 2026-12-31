// The trail: what has hurt, day by day. It counts what was logged and nothing else.
import { addDays, format } from 'date-fns'
import { bodyPainAreas } from '../data/bodyPainMap'

export const painTrail = {
  days: 14,
  // A new run of pain starts after this many days without any.
  newRunAfterDays: 14,
  // When to say it has been going on for a while.
  ongoingHurtDays: 5,
  ongoingRunDays: 7,
  // How recently it must have hurt to ask about it again, or to keep it out of a routine.
  recentDays: 2,
}

export const toDay = (value) => format(value, 'yyyy-MM-dd')
export const shiftDay = (day, amount) => toDay(addDays(new Date(`${day}T12:00:00`), amount))
export const daysBetween = (from, to) => Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86_400_000)
export const painLevel = (severity) => (severity >= 7 ? 4 : severity >= 5 ? 3 : severity >= 3 ? 2 : severity > 0 ? 1 : 0)

export const describeSeverity = (severity) => (severity == null ? 'not logged' : severity > 0 ? `${severity} out of 10` : 'no pain')

export function areaIdForReport({ bodyPart, side }) {
  const part = String(bodyPart ?? '').toLowerCase().trim().replace(/^(left|right) /, '').replace(/ /g, '-')
  return side === 'left' || side === 'right' ? `${side}-${part}` : part
}

export function areaLabel(id) {
  const known = bodyPainAreas.find((area) => area.id === id)?.label
  const words = id.replace(/-/g, ' ')
  return known ?? words.charAt(0).toUpperCase() + words.slice(1)
}

export const compareReports = (first, second) => String(first.date).localeCompare(String(second.date)) || time(first) - time(second)
const time = (report) => Date.parse(report.createdAt ?? '') || 0

export function severityOf(report) {
  const severity = Number(report.severity) || 0
  return Math.max(0, Math.min(10, Math.round(severity > 10 ? severity / 10 : severity)))
}

// Correcting what you logged by hand replaces it; a check-in or checkout that day still counts.
function severityForDay(reports) {
  const byHand = reports.filter((report) => report.sourceType === 'manual').at(-1)
  return Math.max(...reports.filter((report) => report.sourceType !== 'manual').map(severityOf), byHand ? severityOf(byHand) : 0)
}

// Every area that was ever logged, the ones hurting now first.
export function getPainTrails({ checkouts = [], history = [], painReports = [], today }) {
  const answeredDays = new Set([...history, ...checkouts].map((entry) => entry.date).filter(Boolean))
  const byArea = new Map()
  for (const report of [...painReports].filter((item) => item.date).sort(compareReports)) {
    const id = areaIdForReport(report)
    byArea.set(id, [...(byArea.get(id) ?? []), report])
  }

  return [...byArea].map(([id, reports]) => {
    const byDay = new Map()
    reports.forEach((report) => byDay.set(report.date, [...(byDay.get(report.date) ?? []), report]))
    const severities = new Map([...byDay].map(([day, items]) => [day, severityForDay(items)]))
    const hurtDays = [...severities].filter(([, severity]) => severity > 0).map(([day]) => day)
    const lastHurt = hurtDays.at(-1) ?? null
    let runStart = lastHurt
    for (const day of hurtDays.toReversed()) {
      if (daysBetween(day, runStart) > painTrail.newRunAfterDays) break
      runStart = day
    }
    // Null means nothing was logged that day, which is not the same as no pain.
    const severityOn = (day) => severities.get(day) ?? (answeredDays.has(day) ? 0 : null)
    const recent = hurtDays.filter((day) => daysBetween(day, today) >= 0 && daysBetween(day, today) < painTrail.days)
    const latest = reports.at(-1)
    const current = severityOf(latest)
    return {
      bodyPart: latest.bodyPart,
      current,
      hurtCount: recent.length,
      id,
      label: areaLabel(id),
      lastHurt,
      ongoing: current > 0 && recent.length >= painTrail.ongoingHurtDays && daysBetween(runStart, lastHurt) + 1 >= painTrail.ongoingRunDays,
      peak: Math.max(...reports.map(severityOf)),
      reports: reports.toReversed(),
      runStart,
      severityOn,
      side: latest.side ?? 'center',
      trigger: reports.findLast((report) => severityOf(report) > 0 && report.triggerMovement)?.triggerMovement ?? '',
    }
  }).filter((trail) => trail.lastHurt)
    .sort((first, second) => (second.current > 0) - (first.current > 0) || second.lastHurt.localeCompare(first.lastHurt) || second.current - first.current)
}

export function getRecentDays(today, count = painTrail.days) {
  return Array.from({ length: count }, (_, index) => shiftDay(today, index - count + 1))
}

const isRecent = (trail, today) => trail.current > 0 && daysBetween(trail.lastHurt, today) <= painTrail.recentDays

// What hurt yesterday (or the day before) and has no answer yet today.
export function getAreasToAsk(trails, { checkouts = [], history = [], painIssues = [], today }) {
  if ([...history, ...checkouts].some((entry) => entry.date === today)) return []
  return trails.filter((trail) => isRecent(trail, today) && trail.lastHurt !== today
    && !trail.reports.some((report) => report.date === today)
    && findPainIssue(painIssues, trail)?.status !== 'resolved')
}

export const getSoreAreaIds = (trails, today) => trails.filter((trail) => isRecent(trail, today)).map((trail) => trail.id)

export const findPainIssue = (issues, trail) => issues.find((issue) => areaIdForReport(issue) === trail.id)
