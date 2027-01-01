import { afterEach, expect, it, vi } from 'vitest'
import { getUsedPlaces, mapsLink, searchPlaces, toPlaces } from './places'

afterEach(() => vi.unstubAllGlobals())

it('puts places already used first, newest first', () => {
  const schedule = [{ date: '2026-10-01', location: 'Lincoln High School' }, { date: '2026-10-09', location: 'Starfire Sports' }, { date: '2026-10-05', location: 'Starfire Sports' }, { date: '2026-10-02', location: '' }]
  expect(getUsedPlaces(schedule).map((place) => place.label)).toEqual(['Starfire Sports', 'Lincoln High School'])
  expect(getUsedPlaces(schedule, 'linc')).toEqual([{ at: null, label: 'Lincoln High School' }])
  expect(getUsedPlaces([{ date: '2026-10-09', location: 'Home field' }, { date: '2026-10-01', location: 'Home field', locationAt: [47, -122] }])).toEqual([{ at: [47, -122], label: 'Home field' }])
})

it('reads suggestions without repeating them', () => {
  const feature = { geometry: { coordinates: [-122.3, 47.6] }, properties: { city: 'Redmond', name: 'Marymoor Park', state: 'Washington', street: 'Marymoor Way' } }
  expect(toPlaces({ features: [feature, feature, { properties: {} }] })).toEqual([{ address: 'Marymoor Way, Redmond, Washington', at: [47.6, -122.3], label: 'Marymoor Park, Redmond, Washington', name: 'Marymoor Park' }])
  expect(toPlaces(null)).toEqual([])
})

it('asks for sports places first, dropping the last word when there are none', async () => {
  const asked = []
  vi.stubGlobal('fetch', async (url) => {
    const params = new URL(url).searchParams
    const sports = params.has('osm_tag')
    asked.push(`${sports ? 'sports' : 'any'} ${params.get('q')}`)
    const name = sports ? (params.get('q') === 'Starfire' ? 'Starfire Athletic Center' : null) : 'Pro Image Sports'
    return { ok: true, json: async () => ({ features: name ? [{ geometry: { coordinates: [0, 0] }, properties: { name } }] : [] }) }
  })
  const places = await searchPlaces('Starfire Sports')
  expect(places.map((place) => place.label)).toEqual(['Starfire Athletic Center', 'Pro Image Sports'])
  expect(asked.sort()).toEqual(['any Starfire Sports', 'sports Starfire', 'sports Starfire Sports'])
})

it('opens a picked place by its coordinates, and a typed one by its words', () => {
  expect(mapsLink('google', 'Home field', [47.5, -122.3])).toBe('https://www.google.com/maps/search/?api=1&query=47.5%2C-122.3')
  expect(mapsLink('apple', 'Starfire, Tukwila', [47.5, -122.3])).toBe('https://maps.apple.com/?q=Starfire&ll=47.5,-122.3')
  expect(mapsLink('apple', 'Home field')).toBe('https://maps.apple.com/?q=Home%20field')
})
