import { format } from 'date-fns'
import { modernType } from '../../data/sports'
import { eventTitle } from '../../domain/voice/words'
import { getEventSemanticType } from '../../domain/events/eventSemantics'
import { daysBetween, getPainTrails, shiftDay, toDay } from '../../domain/painTrail'
import { isOldScore } from '../../domain/readiness/scoreLabels'
import { bands } from '../../domain/readiness/weights'
import { calendarWeekStart, formatShortDay } from '../../utils/calendarDate'

export const periods = [['28', '4 weeks'], ['84', '12 weeks'], ['all', 'All']]

const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length
const known = (value) => value != null && value !== '' && Number.isFinite(Number(value))

function quantile(values, share) {
  const ordered = [...values].sort((first, second) => first - second)
  const position = (ordered.length - 1) * share
  const low = Math.floor(position)
  return ordered[low] + (ordered[Math.ceil(position)] - ordered[low]) * (position - low)
}

// Everything the screen draws, worked out once.
export function getTrends({ checkouts = [], history = [], nutritionHistory = [], painReports = [], period, schedule = [], today, weekStartsOn = 1 }) {
  const events = new Map(schedule.map((event) => [event.id, event]))
  const checkIns = history.filter((entry) => entry.date && entry.checkInType !== 'post_event')
  const sessions = checkouts.filter((entry) => entry.date && Number(entry.actualMinutes) > 0)
  const scores = checkIns
    .filter((entry) => known(entry.score) && !entry.recommendation?.override)
    .map((entry) => toScore(entry, events.get(entry.eventId)))
    .sort((first, second) => first.at.localeCompare(second.at))
  const nights = [...new Map(checkIns.filter((entry) => Number(entry.sleep) > 0).map((entry) => [entry.date, Number(entry.sleep)]))]
  // Today isn't over, so its food isn't compared yet.
  const carbs = nutritionHistory
    .filter((entry) => entry.date < today && entry.nutritionEntries?.length)
    .map((entry) => [entry.date, entry.nutritionEntries.reduce((sum, item) => sum + (Number(item.carbohydrates) || 0), 0)])
    .filter(([, grams]) => grams > 0)

  const firstDay = [...checkIns, ...sessions, ...painReports].map((entry) => entry.date).concat(carbs.map(([day]) => day)).filter(Boolean).sort()[0] ?? today
  const start = period === 'all' ? [firstDay, shiftDay(today, -27)].sort()[0] : shiftDay(today, 1 - Number(period))
  const recentDays = period === '28' ? 7 : 28
  const recentStart = shiftDay(today, 1 - recentDays)
  const recentName = period === '28' ? 'last week' : 'in the last 4 weeks'
  const span = { bins: getBins(start, today, period === '28', weekStartsOn), recentName, recentStart, start, today }

  return {
    body: getBodyTrend({ checkouts, history, painReports, span }),
    carbs: getAmountTrend(carbs, span),
    readiness: getReadinessTrend(scores, span),
    sleep: getAmountTrend(nights, span),
    span,
    summary: getSummary({ nights, scores, sessions, span }),
    training: getTrainingTrend({ events, sessions, span, weekStartsOn }),
  }
}

function toScore(entry, event) {
  const score = Math.round(Number(entry.score))
  return {
    at: `${entry.date}T${/^\d\d:\d\d/.test(entry.eventTime ?? '') ? entry.eventTime : '12:00'}`,
    correction: entry.correction ?? null,
    day: entry.date,
    id: entry.id ?? entry.createdAt ?? `${entry.date}-${entry.eventId}`,
    isMatch: getEventSemanticType(event ?? { type: entry.eventTitle }) === 'competition',
    isOld: isOldScore(entry),
    reasons: (entry.recommendation?.reasons ?? []).map((reason) => (typeof reason === 'string' ? reason : reason.label)).filter(Boolean).slice(0, 3),
    score,
    title: eventTitle(event ?? { type: entry.eventTitle ?? entry.session }),
    words: bands.find((band) => score >= band.min)?.words ?? '',
  }
}

// Days for four weeks, then weeks, then months once there are more than half a year of them.
function getBins(start, today, daily, weekStartsOn) {
  if (daily) return Array.from({ length: daysBetween(start, today) + 1 }, (_, index) => ({ from: shiftDay(start, index), to: shiftDay(start, index) }))
  return getWeeksOrMonths(start, today, weekStartsOn)
}

function getWeeksOrMonths(start, today, weekStartsOn) {
  const bins = []
  if (daysBetween(start, today) > 182) {
    for (let from = `${start.slice(0, 7)}-01`; from <= today;) {
      const next = `${shiftDay(from, 32).slice(0, 7)}-01`
      bins.push({ from, label: format(new Date(`${from}T12:00:00`), 'MMM'), to: shiftDay(next, -1) })
      from = next
    }
    return bins
  }
  for (let from = toDay(calendarWeekStart(start, weekStartsOn)); from <= today; from = shiftDay(from, 7)) bins.push({ from, label: formatShortDay(from), to: shiftDay(from, 6) })
  return bins
}

const inBin = (bin, day) => day >= bin.from && day <= bin.to
const inSpan = (span, day) => day >= span.start && day <= span.today

function getReadinessTrend(scores, span) {
  const current = scores.filter((item) => !item.isOld)
  const usual = current.length >= 7 ? current : []
  return {
    normal: usual.length ? { high: Math.round(quantile(usual.map((item) => item.score), .75)), low: Math.round(quantile(usual.map((item) => item.score), .25)) } : null,
    points: scores.filter((item) => inSpan(span, item.day)),
  }
}

// Bars are split by team, or by kind of training when there is only one team.
function getTrainingTrend({ events, sessions, span, weekStartsOn }) {
  // Whole weeks, so the first bar isn't cut short.
  const bins = getWeeksOrMonths(span.start, span.today, weekStartsOn)
  const shown = sessions.filter((entry) => entry.date >= bins[0].from && entry.date <= span.today)
  const teamOf = (entry) => events.get(entry.eventId)?.association || 'No team'
  const typeOf = (entry) => modernType(events.get(entry.eventId)?.type ?? entry.plannedType).type
  const groupOf = new Set(sessions.map(teamOf)).size > 1 ? teamOf : typeOf
  const minutes = new Map()
  // Ranked over everything, so a team keeps its color when the period changes.
  sessions.forEach((entry) => minutes.set(groupOf(entry), (minutes.get(groupOf(entry)) ?? 0) + Number(entry.actualMinutes)))
  const ranked = [...minutes].sort((first, second) => second[1] - first[1]).map(([name]) => name).filter((name) => shown.some((entry) => groupOf(entry) === name))
  const groups = ranked.length > 4 ? [...ranked.slice(0, 3), 'Other'] : ranked
  const bars = bins.map((bin) => {
    const parts = groups.map(() => 0)
    shown.filter((entry) => inBin(bin, entry.date)).forEach((entry) => {
      const index = groups.indexOf(groupOf(entry))
      parts[index < 0 ? groups.length - 1 : index] += Number(entry.actualMinutes) / 60
    })
    return { ...bin, parts, total: parts.reduce((sum, value) => sum + value, 0) }
  })
  return { bars, groups, unit: daysBetween(span.start, span.today) > 182 ? 'Hours a month' : 'Hours a week' }
}

function getBodyTrend({ checkouts, history, painReports, span }) {
  return getPainTrails({ checkouts, history, painReports, today: span.today }).map((trail) => {
    const days = Array.from({ length: daysBetween(span.start, span.today) + 1 }, (_, index) => shiftDay(span.start, index))
    const cells = span.bins.map((bin) => {
      const logged = days.filter((day) => inBin(bin, day)).map(trail.severityOn).filter((severity) => severity != null)
      return { ...bin, severity: logged.length ? Math.max(...logged) : null }
    })
    return { cells, hurtDays: days.filter((day) => trail.severityOn(day) > 0).length, id: trail.id, label: trail.label }
  }).filter((area) => area.hurtDays > 0).sort((first, second) => second.hurtDays - first.hurtDays)
}

function getAmountTrend(entries, span) {
  const values = entries.map(([, value]) => value)
  const recent = entries.filter(([day]) => day >= span.recentStart && day <= span.today).map(([, value]) => value)
  const bars = span.bins.map((bin) => {
    const inside = entries.filter(([day]) => inBin(bin, day) && inSpan(span, day)).map(([, value]) => value)
    return { ...bin, value: inside.length ? average(inside) : null }
  })
  return { bars, count: bars.filter((bar) => bar.value != null).length, normal: values.length >= 7 ? quantile(values, .5) : null, recent: recent.length ? average(recent) : null }
}

// The latest part of the period against the rest of it.
function getSummary({ nights, scores, sessions, span }) {
  const earlier = (day) => day >= span.start && day < span.recentStart
  const recent = (day) => day >= span.recentStart && day <= span.today
  const compare = (entries, dayOf, valueOf) => {
    const before = entries.filter((entry) => earlier(dayOf(entry))).map(valueOf)
    const now = entries.filter((entry) => recent(dayOf(entry))).map(valueOf)
    return before.length >= 3 && now.length >= 2 ? average(now) - average(before) : null
  }

  const said = []
  const steady = []
  const first = sessions.map((entry) => entry.date).filter(earlier).sort()[0]
  if (first) {
    const total = (test) => sessions.filter((entry) => test(entry.date)).reduce((sum, entry) => sum + Number(entry.actualMinutes), 0)
    const recentDays = daysBetween(span.recentStart, span.today) + 1
    const usual = total(earlier) / Math.max(1, daysBetween(first, span.recentStart) / recentDays)
    const change = total(recent) / usual
    if (change >= 1.15) said.push('trained more')
    else if (change <= .85) said.push('trained less')
    else steady.push('training')
  }
  const sleep = compare(nights, ([day]) => day, ([, hours]) => hours)
  if (sleep >= .4) said.push('slept more')
  else if (sleep != null && sleep <= -.4) said.push('slept less')
  else if (sleep != null) steady.push('sleep')

  const readiness = compare(scores.filter((item) => !item.isOld), (item) => item.day, (item) => item.score)
  let ending = ''
  if (readiness >= 5) ending = 'readiness went up'
  else if (readiness != null && readiness <= -5) ending = 'readiness dipped'
  else if (readiness != null) { if (said.length) ending = 'readiness held steady'; else steady.push('readiness') }

  const when = span.recentName
  if (said.length) return `You ${said.join(' and ')} ${when}${ending ? `, and ${ending}` : ''}.`
  if (ending) return `${ending.charAt(0).toUpperCase()}${ending.slice(1)} ${when}.`
  if (steady.length) {
    const list = steady.length > 1 ? `${steady.slice(0, -1).join(', ')} and ${steady.at(-1)}` : steady[0]
    return `${list.charAt(0).toUpperCase()}${list.slice(1)} stayed close to your usual ${when}.`
  }
  return 'Keep checking in and out. After a couple of weeks, this will say what’s changing.'
}
