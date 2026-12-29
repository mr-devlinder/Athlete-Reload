import { format, parseISO, startOfYear } from 'date-fns'
import { createRecoveryHistoryRecords } from '../../domain/recovery/historyRecords'
import { calendarWeekStart, localDateKey, parseLocalCalendarDate } from '../../utils/calendarDate'

export function getQuestionChartData(history, checkouts, recovery, schedule) {
  const importantDates = new Set(schedule.filter((event) => ['important', 'priority'].includes(event.importance)).map((event) => event.date))
  const readiness = history.slice().sort(byDate).map((entry) => ({
    label: shortDate(entry.date),
    readiness: finiteOrNull(entry.score),
    importantEvent: importantDates.has(entry.date) ? 'Priority event' : '',
  })).filter((entry) => entry.readiness != null)
  const load = checkouts.slice().sort(byDate).map((entry) => ({
    label: shortDate(entry.sessionDate ?? entry.date),
    sessionLoad: Number(entry.sessionLoad) || Number(entry.actualMinutes ?? 0) * Number(entry.difficulty ?? 0),
  }))
  const recoveryByDate = new Map()
  for (const entry of history) {
    const pain = Math.max(Number(entry.pain) || 0, ...Object.values(entry.painMap ?? {}).map(Number))
    if (pain > 0) recoveryByDate.set(entry.date, { ...(recoveryByDate.get(entry.date) ?? {}), pain: pain * 10 })
  }
  for (const entry of recovery) {
    const date = String(entry.finishedAt ?? entry.completedAt ?? '').slice(0, 10)
    if (date) recoveryByDate.set(date, { ...(recoveryByDate.get(date) ?? {}), completion: finiteOrNull(entry.completionPercentage) })
  }
  const recoveryData = [...recoveryByDate.entries()].sort(([first], [second]) => first.localeCompare(second)).map(([date, values]) => ({ label: shortDate(date), ...values }))
  return { readiness, load, recovery: recoveryData }
}

function finiteOrNull(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function byDate(first, second) {
  return String(first.date ?? first.sessionDate ?? first.completedAt ?? '').localeCompare(String(second.date ?? second.sessionDate ?? second.completedAt ?? ''))
}

function shortDate(value) {
  if (!value) return ''
  try { return format(parseISO(String(value).slice(0, 10)), 'MMM d') } catch { return String(value) }
}

export function getHistoryWindowLabel(windowValue, customRange) {
  if (windowValue === '7') return 'Past 7 days'
  if (windowValue === '28') return 'Past 28 days'
  if (windowValue === '84') return 'Past 12 weeks'
  if (windowValue === 'all') return 'All time'
  if (customRange.start && customRange.end) return `${shortDate(customRange.start)} to ${shortDate(customRange.end)}`
  if (customRange.start) return `Since ${shortDate(customRange.start)}`
  if (customRange.end) return `Through ${shortDate(customRange.end)}`
  return 'Custom range'
}

export function filterByWindow(entries, windowValue, customRange) {
  if (windowValue === 'all') return entries
  const today = new Date()
  const cutoff = windowValue === 'custom'
    ? (customRange.start ? new Date(`${customRange.start}T00:00:00`) : null)
    : startOfLocalDayOffset(today, -(Number(windowValue) - 1))
  const end = windowValue === 'custom' && customRange.end
    ? new Date(`${customRange.end}T23:59:59.999`)
    : endOfLocalDay(today)
  return entries.filter((entry) => {
    const value = entry.date ?? entry.sessionDate ?? entry.completedAt ?? entry.generatedAt ?? entry.refreshedAt ?? entry.createdAt
    if (!value) return false
    const parsed = new Date(String(value).includes('T') ? value : `${value}T12:00:00`)
    return !Number.isNaN(parsed.getTime()) && (!cutoff || parsed >= cutoff) && parsed <= end
  })
}

function startOfLocalDayOffset(date, dayOffset) {
  const value = new Date(date)
  value.setDate(value.getDate() + dayOffset)
  value.setHours(0, 0, 0, 0)
  return value
}

function endOfLocalDay(date) {
  const value = new Date(date)
  value.setHours(23, 59, 59, 999)
  return value
}

export function getInsightIcon(id = '') {
  if (id.includes('sleep')) return 'sleep'
  if (id.includes('pain') || id.includes('soreness')) return 'pain'
  if (id.includes('recovery')) return 'recovery'
  if (id.includes('effort') || id.includes('duration')) return 'workload'
  return 'trend'
}

export function getHistoryAnalytics(history, checkouts, recovery) {
  const finite = (items) => items.map(Number).filter(Number.isFinite)
  const averageDisplay = (items, suffix = '') => items.length ? `${average(items)}${suffix}` : 'Not enough data'
  const performanceValues = checkouts.map((entry) => entry.performanceRating).filter(Boolean)
  const favorable = performanceValues.filter((value) => ['Better', 'Much better', 'Normal', 'A little better'].includes(value)).length
  const painEntries = history.filter((entry) => Number(entry.pain) > 0 || Object.values(entry.painMap ?? {}).some((value) => Number(value) > 0))
  const painAreas = new Set(painEntries.flatMap((entry) => Object.entries(entry.painMap ?? {}).filter(([, value]) => Number(value) > 0).map(([key]) => key)))
  const sessionMinutes = checkouts.reduce((sum, entry) => sum + Number(entry.actualMinutes ?? 0), 0)
  const completedRecovery = recovery.filter((entry) => entry.entry?.completedAt || entry.completedAt)
  const firstHalfPain = painEntries.slice(Math.floor(painEntries.length / 2)).length
  const recentPain = painEntries.slice(0, Math.max(1, Math.floor(painEntries.length / 2))).length
  return {
    averageRpe: averageDisplay(finite(checkouts.map((entry) => entry.difficulty)), '/10'),
    fatigue: averageDisplay(finite(history.map((entry) => entry.fatigue)), '/5'),
    highIntensity: checkouts.filter((entry) => Number(entry.difficulty) >= 8).length,
    painAreas: painAreas.size || 'None recorded',
    painDirection: painEntries.length < 2 ? 'Not enough data' : recentPain < firstHalfPain ? 'Less frequent' : recentPain > firstHalfPain ? 'More frequent' : 'Stable',
    painReports: painEntries.length,
    performance: performanceValues.length ? `${favorable} of ${performanceValues.length} normal or better` : 'Not enough data',
    readinessDetail: history.length >= 4 ? 'Compared across saved check-ins' : 'More check-ins needed for a stable baseline',
    recoveryRate: recovery.length ? Math.round((completedRecovery.length / recovery.length) * 100) : null,
    sessionMinutes,
    sleep: averageDisplay(finite(history.map((entry) => entry.sleep)), 'h'),
    soreness: averageDisplay(finite(history.map((entry) => entry.soreness)), '/5'),
    weeklyLoad: Math.round(checkouts.reduce((sum, entry) => sum + (Number(entry.sessionLoad) || Number(entry.actualMinutes ?? 0) * Number(entry.difficulty ?? 0)), 0) / Math.max(1, Math.ceil(28 / 7))),
  }
}

export function getWindowSummary(history, checkouts) {
  const scores = history.map((entry) => entry.score).filter((score) => score != null && Number.isFinite(Number(score))).map(Number)
  const readiness = scores.length ? average(scores) : null
  const load = Math.round(checkouts.reduce((sum, entry) => sum + (Number(entry.sessionLoad) || (Number(entry.actualMinutes) || 0) * (Number(entry.difficulty) || 0)), 0))
  const soreness = history.map((entry) => Number(entry.soreness)).filter(Number.isFinite)
  const midpoint = Math.floor(soreness.length / 2)
  const recent = midpoint ? average(soreness.slice(0, midpoint)) : null
  const earlier = midpoint ? average(soreness.slice(midpoint)) : null
  return {
    checkInCount: history.length,
    checkoutCount: checkouts.length,
    load,
    readiness,
    sorenessChange: recent == null || earlier == null ? null : Math.round((recent - earlier) * 10) / 10,
  }
}

export function getHistoryArchive(history, checkouts, recoveryCompletions = [], recoveryPlans = [], weekStartsOn = 1) {
  const years = new Map()
  const items = [
    ...history.map((entry) => ({ date: entry.date, entry, kind: 'check-in' })),
    ...checkouts.map((entry) => ({ date: entry.date, entry, kind: 'checkout' })),
    ...createRecoveryHistoryRecords(recoveryPlans, recoveryCompletions, localDateKey),
  ].filter((item) => item.date)

  items.forEach((item) => {
    const itemDate = parseLocalCalendarDate(item.date)
    if (!itemDate) return
    const yearStart = startOfYear(itemDate)
    const weekStart = calendarWeekStart(itemDate, weekStartsOn)
    const yearKey = format(yearStart, 'yyyy')
    const weekKey = format(weekStart, 'yyyy-MM-dd')
    const year = years.get(yearKey) ?? {
      itemCount: 0,
      key: yearKey,
      label: format(yearStart, 'yyyy'),
      weeks: new Map(),
    }
    const week = year.weeks.get(weekKey) ?? {
      items: [],
      key: weekKey,
      label: format(weekStart, 'MMM d'),
    }

    week.items.push(item)
    year.weeks.set(weekKey, week)
    year.itemCount += 1
    years.set(yearKey, year)
  })

  return [...years.values()]
    .map((year) => ({
      ...year,
      weeks: [...year.weeks.values()]
        .map((week) => ({
          ...week,
          items: week.items.sort((first, second) => getHistoryItemSortValue(second) - getHistoryItemSortValue(first)),
        }))
        .sort((first, second) => second.key.localeCompare(first.key)),
    }))
    .sort((first, second) => second.key.localeCompare(first.key))
}

function getHistoryItemSortValue(item) {
  const time = item.entry.eventTime ?? item.entry.time ?? '12:00'
  const calendarTime = new Date(`${item.date}T${time}`).getTime()
  const exactTime = new Date(item.entry.completedAt ?? item.entry.createdAt ?? '').getTime()
  return calendarTime + (Number.isFinite(exactTime) ? exactTime % 86_400_000 : 0)
}

export function getCurrentWeekKey(weekStartsOn = 1) {
  return format(calendarWeekStart(new Date(), weekStartsOn), 'yyyy-MM-dd')
}

export function getCurrentYearKey() {
  return format(startOfYear(new Date()), 'yyyy')
}

export function average(values, digits = 0) {
  const validValues = values.filter((value) => Number.isFinite(value))

  if (validValues.length === 0) return 0

  const result = validValues.reduce((total, value) => total + value, 0) / validValues.length

  return digits > 0 ? result.toFixed(digits) : Math.round(result)
}

export function getCutoffDate(days) {
  if (days === null) return null

  const date = new Date()
  date.setDate(date.getDate() - days)

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
