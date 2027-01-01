import { format, parseISO } from 'date-fns'
import { modernType } from '../../data/sports'
import { eventTitle } from '../../domain/voice/words'
import { shiftDay } from '../../domain/painTrail'
import { describeScore } from '../../domain/readiness/scoreLabels'
import { createRecoveryHistoryRecords } from '../../domain/recovery/historyRecords'
import { localDateKey } from '../../utils/calendarDate'

export const dateFilters = [['any', 'Any date'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['day', 'Pick a day…']]

// Every saved record in one list, newest first, each with the team and type it belongs to.
export function getHistoryList({ checkouts = [], history = [], recoveryCompletions = [], recoveryPlans = [], schedule = [] }) {
  const events = new Map(schedule.map((event) => [event.id, event]))
  const checkoutsById = new Map(checkouts.map((entry) => [entry.id, entry]))
  const about = (eventId, fallback) => {
    const event = events.get(eventId)
    return { team: event?.association || 'No team', type: event?.type ?? (fallback ? modernType(fallback).type : 'Other') }
  }

  const nameOf = (eventId, type) => eventTitle(events.get(eventId) ?? { type })

  return [
    ...history.map((entry) => ({ ...about(entry.eventId, entry.session), date: entry.date, detail: describeScore(entry), entry, kind: 'check-in', title: `${nameOf(entry.eventId, entry.eventTitle ?? entry.session)} check-in` })),
    ...checkouts.map((entry) => ({ ...about(entry.eventId, entry.plannedType), date: entry.date, detail: describeCheckout(entry), entry, kind: 'checkout', title: `${nameOf(entry.eventId, entry.title ?? entry.plannedType)} checkout` })),
    ...createRecoveryHistoryRecords(recoveryPlans, recoveryCompletions, localDateKey).map((item) => {
      if (item.kind === 'recovery-plan') {
        const checkout = checkoutsById.get(item.entry.sourceCheckoutId)
        const name = nameOf(item.entry.sourceEventId ?? checkout?.eventId, item.entry.contextSnapshot?.event?.type ?? checkout?.title)
        return { ...item, ...about(item.entry.sourceEventId ?? checkout?.eventId, checkout?.plannedType), detail: 'What to do after', title: `${name} recovery plan` }
      }
      const routine = item.entry.details?.routineSnapshot ?? item.entry.details?.plan?.routine ?? {}
      return {
        ...item,
        detail: `${Math.max(1, Math.round(Number(item.entry.plannedDurationSeconds ?? routine.estimatedDurationSeconds ?? 0) / 60))} min, ${Math.round(item.entry.completionPercentage ?? 0)}% done`,
        kind: 'mobility-routine',
        team: 'No team',
        title: routine.routineName ?? routine.title ?? 'Mobility routine',
        type: 'Mobility',
      }
    }),
  ].filter((item) => item.date).sort((first, second) => sortValue(second).localeCompare(sortValue(first)))
}

export function filterHistory(items, { date, day, team, type }, today) {
  return items.filter((item) => (team === 'all' || item.team === team)
    && (type === 'all' || item.type === type)
    && (date === 'any' || (date === 'day' ? !day || item.date === day : item.date > shiftDay(today, -Number(date)) && item.date <= today)))
}

export const getChoices = (items, field) => [...new Set(items.map((item) => item[field]))].sort((first, second) => first.localeCompare(second))

export const formatHistoryDay = (day, today) => format(parseISO(day), day.slice(0, 4) === today.slice(0, 4) ? 'EEE, MMM d' : 'MMM d, yyyy')

function describeCheckout(entry) {
  if (entry.participation === 'Did not participate') return 'Did not take part'
  return [entry.actualMinutes == null ? '' : `${entry.actualMinutes} min`, entry.difficulty == null ? '' : `effort ${entry.difficulty}`].filter(Boolean).join(', ')
}

const sortValue = (item) => `${item.date}|${item.entry.completedAt ?? item.entry.createdAt ?? item.entry.generatedAt ?? ''}`
