import { shiftDay } from '../../domain/painTrail'

export const dateFilters = [['any', 'Any date'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['day', 'Pick a day…']]

export function filterHistory(days, { date, day, team, type }, today) {
  return days.filter((item) => (team === 'all' || item.teams.includes(team))
    && (type === 'all' || item.types.includes(type))
    && (date === 'any' || (date === 'day' ? !day || item.date === day : item.date > shiftDay(today, -Number(date)) && item.date <= today)))
}

export const getChoices = (days, field) => [...new Set(days.flatMap((item) => item[field]))].sort((first, second) => first.localeCompare(second))
