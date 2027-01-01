import { describe, expect, it } from 'vitest'
import { normalizeScheduleItem } from '../app/helpers/schedule'
import { getEventDetails } from '../domain/events/eventDetails'
import { eventTitle, theEvent } from '../domain/voice/words'
import { getDefaultLoad, isCompetition, isEventActionable } from '../utils/events'
import { getAfterQuestion, getAthleteSports, getEventTypes, getKinds, getSport, getUsualMinutes, modernType, sportOptions } from './sports'

describe('sports', () => {
  it.each(sportOptions)('%s has everything an event needs', (name) => {
    const sport = getSport(name)
    getEventTypes(name).slice(0, -1).forEach((type) => {
      expect(getKinds(name, type).length).toBeGreaterThan(1)
      expect(getUsualMinutes(name, type)).toBeGreaterThan(0)
    })
    if (sport.competition) expect(isCompetition({ type: sport.competition })).toBe(true)
    expect(Object.values(sport.uses).every((share) => share > 0 && share <= 1)).toBe(true)
  })

  it('offers what fits the choice', () => {
    expect(getKinds('Soccer', 'Game')).toContain('Non-league')
    expect(getKinds('Track and field', 'Practice')).toContain('Hurdles')
    expect(getKinds('Swimming', 'Meet')).not.toContain('League')
    expect(getEventTypes('Soccer').some((type) => /recovery|rest/i.test(type))).toBe(false)
  })

  it.each([
    ['Match', 'Soccer', { type: 'Game' }], ['Match', 'Volleyball', { type: 'Match' }], ['Bout', 'Wrestling', { type: 'Match' }], ['Team training', 'Soccer', { type: 'Practice' }],
    ['Team practice', 'Basketball', { type: 'Practice' }], ['Individual training', 'Soccer', { type: 'Workout' }], ['Gym session', 'Soccer', { type: 'Lift' }], ['Strength training', 'Golf', { type: 'Lift' }],
    ['Easy run', 'Running', { kind: 'Easy', type: 'Run' }], ['Short game practice', 'Golf', { kind: 'Short game', type: 'Practice' }], ['Conditioning', 'Soccer', { kind: 'Conditioning', type: 'Workout' }], ['Rest Day', 'Soccer', { type: 'Rest Day' }],
  ])('reads an old %s (%s) in today’s words', (type, sport, expected) => expect(modernType(type, sport)).toEqual(expected))

  it('sets the effort from the kind', () => {
    expect(getDefaultLoad('Practice', 'Light')).toBe('Low')
    expect(getDefaultLoad('Practice', 'Full contact')).toBe('High')
    expect(getDefaultLoad('Practice', 'Tactical')).toBe('Medium')
  })

  it('asks a question after only where the answer changes something', () => {
    expect(getAfterQuestion('Baseball', { type: 'Game' })).toMatchObject({ key: 'pitches' })
    expect(getAfterQuestion('Football', { eventSubtype: 'Normal', type: 'Practice' })).toMatchObject({ key: 'contact', options: ['None', 'Some', 'Full'] })
    expect(getAfterQuestion('Running', { type: 'Run' })).toMatchObject({ key: 'actualDistance' })
    expect(getAfterQuestion('Soccer', { type: 'Game' })).toBe(null)
    expect(getAfterQuestion('Football', { type: 'Lift' })).toBe(null)
  })

  it('keeps the main sport first', () => expect(getAthleteSports({ sport: 'Soccer', sportProfiles: [{ sport: 'Running' }, { sport: 'Soccer' }] })).toEqual(['Soccer', 'Running']))
})

describe('an event says everything about itself', () => {
  const final = { type: 'Game', eventSubtype: 'Final', opponent: 'Northside', venue: 'Home', surface: 'Turf', association: 'City FC', location: 'Starfire Sports, Tukwila, Washington' }

  it('in its name and one line', () => {
    expect(eventTitle(final)).toBe('Final vs Northside')
    expect(getEventDetails(final)).toBe('City FC · Home · Turf · Starfire Sports')
    expect(eventTitle({ ...final, eventSubtype: 'Knockout' })).toBe('Knockout game vs Northside')
    expect(theEvent({ type: 'Meet', eventSubtype: 'Championship' })).toBe('your championship meet')
    expect(getEventDetails({ type: 'Run', eventSubtype: 'Easy', expectedIntensity: 'low', sportWorkload: { plannedDistance: 8046.72 } })).toBe('Easy · 5 mi')
    expect(getEventDetails({ type: 'Practice', eventSubtype: 'Normal', association: '' })).toBe('')
  })

  it('and old saved events lose "Personal"', () => {
    expect(normalizeScheduleItem({ association: 'Personal', date: '2026-10-14', time: '18:00', title: 'Team training', type: 'Team training' }, 0)).toMatchObject({ association: '', title: 'Practice', type: 'Practice' })
  })

  it('stops counting once it is canceled', () => {
    expect(isEventActionable(final)).toBe(true)
    expect(isEventActionable({ ...final, canceledAt: '2026-10-14T10:00:00Z' })).toBe(false)
  })
})
