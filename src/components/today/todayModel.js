import { format, subDays } from 'date-fns'
import { hasEventStarted, isAllDayEvent, isEventActionable, isRestDayEvent, parseEventDateTime } from '../../utils/events'
import { formatHydration } from '../../utils/units'

const CHECK_IN_WINDOW_MS = 3 * 60 * 60 * 1000

export function getCurrentStateSignals({ dailyRecommendation, dailyWellness, recovery, todayCheckIn, unitSystem }) {
  if (!todayCheckIn && !dailyWellness?.nutritionEntries?.length && !dailyWellness?.hydrationMl) return []

  const signals = []
  const activePain = Object.entries(todayCheckIn?.painMap ?? {}).filter(([, severity]) => Number(severity) > 0).sort((first, second) => Number(second[1]) - Number(first[1]))
  if (activePain.length) signals.push({ label: 'Pain', value: `${formatSignalLabel(activePain[0][0])} · ${activePain[0][1]}/10`, detail: todayCheckIn?.painAffectsMovement ? 'Reported to change movement or performance; this takes priority.' : todayCheckIn?.hurtsWhen ? `Reported with ${todayCheckIn.hurtsWhen}.` : 'Included in the current event plan.', tone: todayCheckIn?.painAffectsMovement ? 'danger' : 'caution', priority: 100 })
  if (todayCheckIn?.illness === true || String(todayCheckIn?.illness ?? '').toLowerCase() === 'yes') signals.push({ label: 'Illness', value: 'Symptoms reported', detail: 'The current recommendation should be followed before normal participation.', tone: 'danger', priority: 95 })
  if (todayCheckIn?.sleep != null) signals.push({
    label: 'Sleep',
    value: `${Number(todayCheckIn.sleep).toFixed(Number(todayCheckIn.sleep) % 1 ? 1 : 0)} hours`,
    detail: todayCheckIn.sleepQuality != null ? `${todayCheckIn.sleepQuality}/5 perceived restoration` : 'Duration logged; restoration was not recorded.',
    tone: Number(todayCheckIn.sleep) < 7 ? 'caution' : '',
    priority: Number(todayCheckIn.sleep) < 7 ? 80 : 35,
  })
  if (todayCheckIn?.fatigue != null) signals.push({
    label: 'Fatigue',
    value: `${todayCheckIn.fatigue}/5`,
    detail: Number(todayCheckIn.fatigue) >= 4 ? 'Higher fatigue is shaping today’s guidance.' : 'No unusually high fatigue reported.',
    tone: Number(todayCheckIn.fatigue) >= 4 ? 'caution' : '',
    priority: Number(todayCheckIn.fatigue) >= 4 ? 85 : 40,
  })
  if (todayCheckIn?.soreness != null && Number(todayCheckIn.soreness) >= 3) signals.push({
    label: 'Soreness',
    value: `${todayCheckIn.soreness}/5`,
    detail: Number(todayCheckIn.soreness) >= 4 ? 'Reassess during the warm-up.' : 'Noticeable, without a reported major limitation.',
    tone: Number(todayCheckIn.soreness) >= 4 ? 'caution' : '',
    priority: Number(todayCheckIn.soreness) >= 4 ? 82 : 55,
  })
  if (dailyWellness?.nutritionEntries?.length) signals.push({
    label: 'Fueling',
    value: `${dailyWellness.nutritionEntries.length} item${dailyWellness.nutritionEntries.length === 1 ? '' : 's'} logged`,
    detail: 'Today’s food log is available to preparation and recovery context.',
    priority: 30,
  })
  if (Number(dailyWellness?.hydrationMl) > 0) signals.push({
    label: 'Hydration',
    value: `${formatHydration(dailyWellness.hydrationMl, unitSystem)} logged`,
    detail: 'Use thirst, conditions, and your normal routine; avoid catch-up drinking.',
    priority: 28,
  })
  if (!dailyRecommendation && recovery.readinessAverage !== '—') signals.push({
    label: 'Recent pattern',
    value: recovery.readinessAverage,
    detail: 'Recent readiness average; complete today’s check-in for current guidance.',
    priority: 20,
  })
  if (!signals.length && dailyRecommendation) signals.push({ label: 'Current plan', value: dailyRecommendation.label ?? 'Check-in reviewed', detail: dailyRecommendation.summary, tone: dailyRecommendation.tone, priority: 10 })
  return signals.sort((first, second) => (second.priority ?? 0) - (first.priority ?? 0)).slice(0, 3)
}

function formatSignalLabel(value) { return String(value).replace(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) }

export function formatTimeLabel(value) {
  if (!value) return ''
  if (!/^\d{2}:\d{2}$/.test(value)) return value

  const [hourText, minuteText] = value.split(':')
  const hour = Number(hourText)
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour % 12 || 12

  return `${displayHour}:${minuteText} ${suffix}`
}

export function getEntriesSince(entries, daysBack) {
  const cutoff = subDays(new Date(), daysBack)
  cutoff.setHours(0, 0, 0, 0)

  return entries.filter((entry) =>
    entry.date && new Date(`${entry.date}T12:00:00`) >= cutoff
  )
}

export function getEntriesBetween(entries, startDaysBack, endDaysBack) {
  const start = subDays(new Date(), startDaysBack)
  const end = subDays(new Date(), endDaysBack)
  start.setHours(0, 0, 0, 0)
  end.setHours(23, 59, 59, 999)

  return entries.filter((entry) => {
    if (!entry.date) return false
    const date = new Date(`${entry.date}T12:00:00`)
    return date >= start && date <= end
  })
}

export function getRecoverySummary(recentHistory, previousHistory) {
  const readinessAverage = average(recentHistory.map((entry) => entry.score))
  const previousReadiness = average(previousHistory.map((entry) => entry.score))

  return {
    fatigueAverage: average(recentHistory.map((entry) => entry.fatigue)),
    readinessAverage,
    readinessChange: readinessAverage - previousReadiness,
    sleepAverage: average(recentHistory.map((entry) => Number(entry.sleep)), 1),
  }
}

export function getTodayPlan(schedule, history, checkouts, dailyWellness, recoveryCompletions, now, unitSystem) {
  const todayIso = toIsoDate(now)
  const todayEvents = schedule
    .filter((event) => event.date === todayIso)
    .sort((first, second) => parseEventDateTime(first) - parseEventDateTime(second))
  const activeEvent = todayEvents.find((event) =>
    isEventActionable(event) && !checkouts.some((checkout) => checkout.eventId === event.id)
  )

  const eventMoments = todayEvents.map((event) => {
      if (isAllDayEvent(event)) return { ...event, action: null, status: `${isRestDayEvent(event) ? 'Planned rest' : 'Planned recovery'} · All day`, statusTone: 'complete' }
      const hasPre = history.some((entry) => entry.eventId === event.id)
      const hasPost = checkouts.some((checkout) => checkout.eventId === event.id)
      const eventStarted = hasEventStarted(event)
      const isActiveEvent = event.id === activeEvent?.id

      if (hasPost) return { ...event, action: null, kind: 'event complete', status: 'Checkout saved · recovery context updated', statusTone: 'complete' }
      if (isActiveEvent && eventStarted && hasPre) {
        return { ...event, action: 'post', kind: 'event checkout-due', status: 'Event started · checkout is due', statusTone: 'warning' }
      }
      if (hasPre || !isActiveEvent) return { ...event, action: null, kind: 'event', status: hasPre ? 'Check-in saved · event plan ready' : `${getEventDemandLabel(event)} planned`, statusTone: 'ready' }

      const eventTime = parseEventDateTime(event)
      if (eventTime && eventTime - now > CHECK_IN_WINDOW_MS) {
        return { ...event, action: null, kind: 'event', status: `Check-in opens at ${format(new Date(eventTime - CHECK_IN_WINDOW_MS), 'h:mm a')}`, statusTone: 'ready' }
      }
      return { ...event, action: 'pre', kind: 'event checkin-due', status: 'Check-in open · get your event plan', statusTone: 'pending' }
    })

  const nutritionEntries = dailyWellness?.date === todayIso ? (dailyWellness.nutritionEntries ?? []) : []
  const fuelingMoments = nutritionEntries.length ? [{
    id: 'home-fueling',
    kind: 'fueling',
    sortValue: latestTimeValue(nutritionEntries.map((entry) => entry.loggedAt), 8 * 60),
    timeLabel: getLatestTimeLabel(nutritionEntries.map((entry) => entry.loggedAt), 'Today'),
    title: `${nutritionEntries.length} fueling item${nutritionEntries.length === 1 ? '' : 's'} logged`,
    status: summarizeLoggedMeals(nutritionEntries),
  }] : []
  const hydrationMoments = Number(dailyWellness?.hydrationMl) > 0 && dailyWellness?.date === todayIso ? [{
    id: 'home-hydration',
    kind: 'hydration',
    sortValue: latestTimeValue((dailyWellness.mealTiming?.waterEntries ?? []).map((entry) => entry.loggedAt), 8 * 60 + 1),
    timeLabel: getLatestTimeLabel((dailyWellness.mealTiming?.waterEntries ?? []).map((entry) => entry.loggedAt), 'Today'),
    title: `${formatHydration(dailyWellness.hydrationMl, unitSystem)} hydration logged`,
    status: '',
  }] : []
  const recoveryMoments = (recoveryCompletions ?? []).filter((entry) => String(entry.completedAt ?? '').slice(0, 10) === todayIso).slice(0, 1).map((entry) => ({
    id: `home-recovery-${entry.id}`,
    kind: 'recovery',
    sortValue: latestTimeValue([entry.completedAt], 22 * 60),
    timeLabel: getLatestTimeLabel([entry.completedAt], 'Today'),
    title: 'Recovery routine completed',
    status: `${entry.details?.plan?.routine?.title ?? 'Guided movement'} added to the living plan`,
  }))

  return [...fuelingMoments, ...hydrationMoments, ...eventMoments.map((event) => ({ ...event, sortValue: getEventMinute(event) })), ...recoveryMoments]
    .sort((first, second) => first.sortValue - second.sortValue)
}

export function getRelevantCheckIn(history, event, now) {
  const todayIso = toIsoDate(now)
  if (event?.id) return history.filter((entry) => entry.checkInType !== 'post_event' && entry.eventId === event.id).sort((first, second) => String(second.createdAt ?? second.date).localeCompare(String(first.createdAt ?? first.date)))[0] ?? null
  return history.filter((entry) => entry.date === todayIso && entry.checkInType !== 'post_event').sort((first, second) => String(second.createdAt ?? '').localeCompare(String(first.createdAt ?? '')))[0] ?? null
}

export function getPrimaryHomeAction({ dailyRecommendation, dueCheckout, checkInReminder, latestRecoveryPlan, nextEvent, onGoCheckIn, onOpenCheckout, onViewRecovery, recoveryPriorities, todayCheckIn }) {
  if (dueCheckout) return { label: 'Complete checkout', detail: `Capture how ${getEventName(dueCheckout)} actually felt so Recovery responds to the completed session.`, onClick: () => onOpenCheckout(dueCheckout) }
  if (checkInReminder) return { label: 'Complete check-in', detail: `Build a current plan for ${getEventName(checkInReminder)} from sleep, fatigue, soreness, stress, illness, and pain.`, onClick: () => onGoCheckIn(checkInReminder) }
  if (todayCheckIn && dailyRecommendation) {
    const action = dailyRecommendation.primaryAction
    return {
      label: action?.label ?? dailyRecommendation.label ?? 'Follow your event plan',
      detail: action?.instruction ?? action?.detail ?? dailyRecommendation.action ?? dailyRecommendation.summary,
      onClick: undefined,
    }
  }
  if (latestRecoveryPlan) return { label: latestRecoveryPlan.label ?? 'Continue recovery plan', detail: normalizeRecommendationItem(recoveryPriorities[0]) ?? latestRecoveryPlan.action ?? latestRecoveryPlan.summary, onClick: onViewRecovery }
  if (nextEvent) return { label: `Prepare for ${getEventName(nextEvent)}`, detail: 'Check-in opens closer to the event so guidance reflects your current state.', onClick: undefined }
  return { label: 'Plan what comes next', detail: 'Add the next event to connect preparation, checkout, recovery, nutrition, and trends.', onClick: undefined }
}

export function getRecommendationNextMoves(recommendation, primaryDetail) {
  if (!recommendation) return []
  const horizonActions = [
    ...(recommendation.actionHorizons?.before_event ?? []),
    ...(recommendation.actionHorizons?.during_event ?? []),
  ]
  const preferredSections = ['pre-event-timeline', 'warm-up-focus', 'fueling-target', 'hydration-target', 'performance-focus', 'event-preparation']
  const sections = Object.fromEntries((recommendation.reportSections ?? []).map((section) => [section.id, section]))
  const structured = preferredSections.flatMap((id) => sections[id] ? [...(sections[id].items ?? []), sections[id].summary] : [])
  const legacy = [...(recommendation.preparation ?? []), ...(recommendation.focus ?? [])]
  const primaryKey = normalizeComparableText(primaryDetail)
  return [...horizonActions, ...structured, ...legacy].map(normalizeRecommendationItem).filter(Boolean).filter((item, index, items) => {
    const key = normalizeComparableText(item)
    return key !== primaryKey && items.findIndex((candidate) => normalizeComparableText(candidate) === key) === index
  }).slice(0, 2)
}

export function getEventDemandLabel(event) {
  const minutes = Number(event?.plannedMinutes ?? event?.expectedDuration ?? 0)
  const load = String(event?.load ?? event?.intensity ?? '').trim()
  return [minutes ? `${minutes} min` : '', load ? `${load.toLowerCase()} demand` : ''].filter(Boolean).join(' · ') || 'Event details'
}

export function normalizeRecommendationItem(item) {
  return typeof item === 'string' ? item.trim() : String(item?.instruction ?? item?.title ?? item?.label ?? '').trim()
}

function normalizeComparableText(value) { return String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() }

function getEventMinute(event) { const [hours = 23, minutes = 59] = String(event?.time ?? '23:59').split(':').map(Number); return hours * 60 + minutes }

function latestTimeValue(values, fallback) { const dates = values.map((value) => new Date(value)).filter((value) => !Number.isNaN(value.getTime())); return dates.length ? Math.max(...dates.map((value) => value.getHours() * 60 + value.getMinutes())) : fallback }

function getLatestTimeLabel(values, fallback) { const dates = values.map((value) => new Date(value)).filter((value) => !Number.isNaN(value.getTime())); return dates.length ? format(new Date(Math.max(...dates.map(Number))), 'h:mm a') : fallback }

function summarizeLoggedMeals(entries) { const meals = [...new Set(entries.map((entry) => entry.meal).filter(Boolean))]; return meals.length ? `${meals.join(', ')}` : '' }

export function getNextEvent(schedule, now) {
  return schedule
    .filter((event) => {
      const eventDate = parseEventDateTime(event)
      return eventDate && eventDate > now
    })
    .sort((first, second) => parseEventDateTime(first) - parseEventDateTime(second))[0]
}

export function getCheckInReminder(schedule, history, now) {
  const threeHoursFromNow = new Date(now.getTime() + CHECK_IN_WINDOW_MS)

  return schedule.find((event) => {
    if (!isEventActionable(event)) return false
    const eventDate = parseEventDateTime(event)
    const hasPreCheckIn = history.some((entry) => entry.eventId === event.id)
    const isToday = event.date === toIsoDate(now)

    return isToday && eventDate && eventDate > now && eventDate <= threeHoursFromNow && !hasPreCheckIn
  })
}

export function getEventName(event) {
  return event.title || event.type || 'Training'
}

function average(values, decimals = 0) {
  const cleanValues = values
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value))

  if (cleanValues.length === 0) return decimals > 0 ? '0.0' : 0

  const result = cleanValues.reduce((sum, value) => sum + value, 0) / cleanValues.length

  return decimals > 0 ? result.toFixed(decimals) : Math.round(result)
}

function toIsoDate(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
