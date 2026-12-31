import { expect, it } from 'vitest'
import { getUsedPlaces, toPlaces } from './places'

it('puts places already used first, newest first', () => {
  const schedule = [{ date: '2026-10-01', location: 'Lincoln High School' }, { date: '2026-10-09', location: 'Starfire Sports' }, { date: '2026-10-05', location: 'Starfire Sports' }, { date: '2026-10-02', location: '' }]
  expect(getUsedPlaces(schedule)).toEqual(['Starfire Sports', 'Lincoln High School'])
  expect(getUsedPlaces(schedule, 'linc')).toEqual(['Lincoln High School'])
})

it('reads suggestions without repeating them', () => {
  const feature = { geometry: { coordinates: [-122.3, 47.6] }, properties: { city: 'Redmond', name: 'Marymoor Park', state: 'Washington' } }
  expect(toPlaces({ features: [feature, feature, { properties: {} }] })).toEqual([{ at: [47.6, -122.3], label: 'Marymoor Park, Redmond, Washington' }])
  expect(toPlaces(null)).toEqual([])
})
