// History, one entry per day: what was done, what it shows, and what happened next.
// Everything here is worked out from what the athlete logged. With nothing real to say,
// it says nothing.
import { format, parseISO } from 'date-fns'
import { isEventActionable, parseEventDateTime } from '../../utils/events'
import { areaIdForReport, areaLabel, severityOf, shiftDay } from '../painTrail'
import { capitalize, eventTitle, eventWord } from '../voice/words'

const HOUR = 3_600_000
const USUAL_DAYS = 28

export function getHistoryDays({ checkouts = [], history = [], nutritionHistory = [], painReports = [], recoveryCompletions = [], schedule = [] }, now = new Date()) {
  const events = new Map(schedule.map((event) => [event.id, event]))
  const done = checkouts.filter((entry) => entry.participation !== 'Did not participate')
  const satOut = new Set(checkouts.filter((entry) => entry.participation === 'Did not participate').map((entry) => entry.eventId))
  // A check-in counts once its session has started, unless it was canceled or sat out.
  const checkedIn = history.filter((entry) => entry.checkInType !== 'post_event' && events.has(entry.eventId) && isEventActionable(events.get(entry.eventId)) && !satOut.has(entry.eventId) && !(parseEventDateTime(events.get(entry.eventId)) > now))
  const dates = [...new Set([...done, ...checkedIn].map((entry) => entry.date).filter(Boolean))].sort().reverse()

  return dates.map((date) => {
    const checkIns = history.filter((entry) => entry.date === date && entry.checkInType !== 'post_event')
    const ids = [...new Set([...done, ...checkedIn].filter((entry) => entry.date === date).map((entry) => entry.eventId ?? entry.id))]
    const sessions = ids.map((id) => {
      const checkout = done.find((entry) => entry.date === date && (entry.eventId ?? entry.id) === id)
      const event = events.get(id) ?? { title: checkout?.title, type: checkout?.plannedType }
      const checkIn = latest(checkIns.filter((entry) => entry.eventId === id))
      return { checkIn, checkout, event }
    }).sort((first, second) => String(first.event.time ?? '').localeCompare(String(second.event.time ?? '')))
    const answers = latest(checkIns)
    const wellness = nutritionHistory.find((entry) => entry.date === date)
    const day = {
      answers,
      date,
      effort: highest(sessions.map(({ checkout }) => checkout?.difficulty)),
      food: wellness?.nutritionEntries ?? [],
      minutes: sum(sessions.map(({ checkout }) => checkout?.actualMinutes)) || null,
      plans: sessions.map(({ checkIn }) => checkIn?.recommendation?.message?.todo).filter(Boolean),
      routines: recoveryCompletions.filter((item) => dayOf(item.completedAt ?? item.finishedAt) === date && !['planned', 'in_progress'].includes(item.status)),
      sessions,
      sleep: known(checkIns.find((entry) => known(entry.sleep) != null)?.sleep),
      teams: [...new Set(sessions.map(({ event }) => event.association || 'No team'))],
      types: [...new Set(sessions.map(({ event }) => event.type ?? 'Other'))],
      waterMl: Number(wellness?.hydrationMl) || 0,
    }
    const pain = painAround(painReports, date)
    return {
      ...day,
      insights: getInsights(day, { done, history, painReports }),
      next: getNext(date, history, painReports),
      pain,
      records: [
        ...checkouts.filter((entry) => entry.date === date).map((entry) => ({ entry, kind: 'checkout' })),
        ...history.filter((entry) => entry.date === date).map((entry) => ({ entry, kind: 'check-in' })),
      ],
      title: getTitle(day),
    }
  })
}

// What happened, not when: "Long futsal on tired legs".
export function getTitle({ answers, sessions, sleep }) {
  const [main, ...others] = sessions.slice().sort((first, second) => load(second) - load(first))
  const name = (session) => {
    const { event } = session
    if (/futsal/i.test(`${event.title} ${event.note ?? ''}`)) return 'futsal'
    return eventWord(event)
  }
  const minutes = known(main.checkout?.actualMinutes)
  const effort = known(main.checkout?.difficulty)
  const size = minutes >= 120 ? 'long ' : effort >= 8 ? 'hard ' : effort != null && effort <= 3 ? 'easy ' : ''
  const subtype = main.event.type === 'Lift' && /upper|lower|full/i.test(main.event.eventSubtype ?? '') ? `${main.event.eventSubtype.toLowerCase()} ` : ''
  let title = `${size}${subtype}${subtype ? 'lift' : name(main)}`
  if (main.event.opponent) title += ` vs ${main.event.opponent}`
  if (others.length) title += ` and ${others.length === 1 ? name(others[0]) : `${others.length} more`}`

  const sore = Object.entries(answers?.painMap ?? {}).filter(([, severity]) => Number(severity) >= 3).sort((first, second) => second[1] - first[1])[0]
  const tired = Number(answers?.fatigue) >= 4 || Number(answers?.soreness) >= 4
  if (sore) title += ` with a sore ${areaLabel(sore[0]).toLowerCase()}`
  else if (sleep != null && sleep < 7) title += ` on ${sleep} hours of sleep`
  else if (tired) title += answers?.soreArea === 'legs' || Number(answers?.legHeaviness) >= 4 ? ' on tired legs' : ' while worn out'
  return capitalize(title)
}

// At most two things they wouldn't notice from the numbers alone.
function getInsights(day, { done, history, painReports }) {
  const { date, food, sessions, sleep } = day
  const found = []

  sessions.forEach(({ checkIn, checkout }) => {
    Object.entries(checkout?.painMap ?? {}).forEach(([area, after]) => {
      const before = Number(checkIn?.painMap?.[area] ?? 0)
      if (checkIn && Number(after) > before) found.push({ rank: 5, text: `Your ${areaLabel(area).toLowerCase()} went from ${before} to ${after} out of 10 during the ${eventWord({ type: checkout.plannedType, title: checkout.title })}.` })
    })
  })

  const loadOf = (entry) => (Number(entry.actualMinutes) || 0) * (Number(entry.difficulty) || 0)
  const total = sum(done.filter((entry) => entry.date === date).map(loadOf))
  const earlier = done.filter((entry) => entry.date < date && entry.date >= shiftDay(date, -USUAL_DAYS)).map(loadOf).filter(Boolean)
  if (total && earlier.length >= 3) {
    const usual = median(earlier)
    if (total > Math.max(...earlier)) found.push({ rank: 4, text: 'This was your biggest day of training in 4 weeks.' })
    else if (total >= usual * 1.5) found.push({ rank: 3, text: `This was about ${Math.round((total / usual) * 10) / 10} times your usual session.` })
    else if (total <= usual * 0.5) found.push({ rank: 2, text: 'This was less than half your usual session.' })
  }

  let streak = 1
  let minutes = sum(done.filter((entry) => entry.date === date).map((entry) => entry.actualMinutes))
  while (done.some((entry) => entry.date === shiftDay(date, -streak))) {
    minutes += sum(done.filter((entry) => entry.date === shiftDay(date, -streak)).map((entry) => entry.actualMinutes))
    streak += 1
  }
  if (streak >= 3) found.push({ rank: 3, text: `That made ${streak} days of training in a row, ${Math.round((minutes / 60) * 10) / 10} hours in all.` })

  const nights = history.filter((entry) => entry.date < date && entry.date >= shiftDay(date, -USUAL_DAYS)).map((entry) => known(entry.sleep)).filter((value) => value != null)
  if (sleep != null && nights.length >= 5) {
    const gap = Math.round((sleep - median(nights)) * 2) / 2
    if (Math.abs(gap) >= 1.5) found.push({ rank: 2, text: `You slept ${Math.abs(gap)} hours ${gap < 0 ? 'less' : 'more'} than you usually do.` })
  }

  const ends = sessions.map(endOf).filter(Boolean)
  const end = ends.length ? Math.max(...ends) : null
  if (end && food.length) {
    const after = food.map((entry) => Date.parse(entry.loggedAt)).filter((time) => time >= end).sort((a, b) => a - b)[0]
    const hours = after ? (after - end) / HOUR : null
    if (hours >= 2) found.push({ rank: 3, text: `Your first food after training was ${Math.floor(hours)} hours later.` })
  }

  const hurtDays = new Map()
  painReports.filter((report) => report.date <= date && report.date > shiftDay(date, -14) && severityOf(report) > 0)
    .forEach((report) => hurtDays.set(areaIdForReport(report), (hurtDays.get(areaIdForReport(report)) ?? new Set()).add(report.date)))
  hurtDays.forEach((dates, area) => {
    if (dates.size >= 4 && dates.has(date)) found.push({ rank: 4, text: `By then your ${areaLabel(area).toLowerCase()} had hurt on ${dates.size} of the last 14 days.` })
  })

  return found.sort((first, second) => second.rank - first.rank).slice(0, 2).map((item) => item.text)
}

// The worst each hurting area got on each of the days around this one.
function painAround(painReports, date) {
  const days = Array.from({ length: 7 }, (_, index) => shiftDay(date, index - 4))
  const areas = new Map()
  painReports.filter((report) => days.includes(report.date)).forEach((report) => {
    const id = areaIdForReport(report)
    const row = areas.get(id) ?? new Map()
    areas.set(id, row.set(report.date, Math.max(row.get(report.date) ?? 0, severityOf(report))))
  })
  return [...areas].filter(([, row]) => [...row.values()].some((severity) => severity > 0))
    .map(([id, row]) => ({ days: days.map((day) => ({ day, severity: row.get(day) ?? null })), label: areaLabel(id) }))
}

function getNext(date, history, painReports) {
  const tomorrow = shiftDay(date, 1)
  const checkIn = latest(history.filter((entry) => entry.date === tomorrow && entry.checkInType !== 'post_event'))
  const lines = []
  if (known(checkIn?.sleep) != null) lines.push(`You slept ${known(checkIn.sleep)} hours.`)
  if (known(checkIn?.ready) != null) lines.push(`You felt ${checkIn.ready} out of 5 ready.`)
  if (known(checkIn?.soreness) >= 3) lines.push(`Soreness was ${checkIn.soreness} out of 5.`)
  const worst = painReports.filter((report) => report.date === tomorrow && severityOf(report) > 0).sort((first, second) => severityOf(second) - severityOf(first))[0]
  if (worst) lines.push(`Your ${areaLabel(areaIdForReport(worst)).toLowerCase()} was at ${severityOf(worst)} out of 10.`)
  return lines
}

function endOf({ checkout, event }) {
  const start = parseEventDateTime(event)
  return start && checkout ? start.getTime() + Number(checkout.actualMinutes ?? 0) * 60_000 : null
}

export const sessionTitle = ({ event }) => eventTitle(event)
export const formatDay = (day) => format(parseISO(day), 'EEEE, MMM d')

const load = ({ checkout }) => (Number(checkout?.actualMinutes) || 0) * (Number(checkout?.difficulty) || 1)
const known = (value) => (value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value))
const sum = (values) => values.reduce((total, value) => total + (Number(value) || 0), 0)
const highest = (values) => values.map(known).filter((value) => value != null).sort((a, b) => b - a)[0] ?? null
const latest = (entries) => entries.slice().sort((first, second) => String(second.createdAt ?? '').localeCompare(String(first.createdAt ?? '')))[0] ?? null
const dayOf = (value) => (value ? format(new Date(value), 'yyyy-MM-dd') : null)

function median(values) {
  const ordered = values.slice().sort((first, second) => first - second)
  const middle = Math.floor(ordered.length / 2)
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2
}
