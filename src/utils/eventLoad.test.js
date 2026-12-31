import { describe, expect, it } from 'vitest'
import { getCheckoutQuestionSchema } from '../domain/events/checkoutQuestionSchema'
import { getTurnaround } from '../domain/readiness/turnaround'
import { createRecurringEvents, emptyEvent } from '../components/schedule/scheduleHelpers'
import { getDefaultLoad, isCompetition } from './events'

describe('what counts as a competition', () => {
  it.each(['Game', 'Match', 'Meet', 'Race', 'Round', 'Bout', 'Tournament'])('%s is one, and is hard by default', (type) => {
    expect(isCompetition({ type })).toBe(true)
    expect(getDefaultLoad(type)).toBe('High')
  })

  it.each(['Team practice', 'Short game practice', 'Gym session', 'Ground work'])('%s is not', (type) => expect(isCompetition({ type })).toBe(false))

  it('asks golf questions that fit', () => {
    expect(getCheckoutQuestionSchema({ type: 'Round' }, { sport: 'Golf' }).kind).toBe('competition')
    expect(getCheckoutQuestionSchema({ type: 'Short game practice' }, { sport: 'Golf' }).kind).toBe('training')
  })

  it('flags a short turnaround after a match as well as a game', () => {
    const evening = { id: 'b', date: '2026-12-31', time: '19:00', type: 'Team training' }
    const morning = (type) => ({ id: 'a', date: '2026-12-31', time: '07:00', type, load: 'Medium', plannedMinutes: 90 })
    expect(getTurnaround(evening, [morning('Match'), evening])).toBe('Short turnaround: 11 hours after Match')
    expect(getTurnaround(evening, [morning('Team training'), evening])).toBe('')
  })
})

it('keeps the effort that was chosen when an event is saved or repeated', () => {
  const saved = createRecurringEvents({ ...emptyEvent, type: 'Team training', load: 'High', expectedIntensity: 'maximal', repeat: 'Weekly', repeatCount: 2 })
  expect(saved.map((event) => event.load)).toEqual(['High', 'High'])
})
