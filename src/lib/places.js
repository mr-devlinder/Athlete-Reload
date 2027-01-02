// Place suggestions from Photon, a free search of OpenStreetMap: towns, but also fields,
// schools and gyms. It can be slow or away, so nothing in the app depends on an answer.
const NEAR_KEY = 'athlete-reload:near'
const cache = new Map()

// Fields, gyms and schools are asked for on their own, so they aren't buried under streets and shops.
const SPORTS_TAGS = ['leisure', 'amenity:school', 'amenity:university', 'amenity:college']

export async function searchPlaces(query, { signal } = {}) {
  const text = query?.trim()
  if (!text || text.length < 3) return []
  const near = readNear()
  const key = `${text.toLocaleLowerCase()}|${near?.join(',') ?? ''}`
  if (cache.has(key)) return cache.get(key)

  const [sports, others] = await Promise.allSettled([searchSportsPlaces(text, near, signal), askPhoton(text, near, { signal })])
  if (sports.status === 'rejected' && others.status === 'rejected') throw sports.reason
  const places = unique([...(sports.value ?? []), ...(others.value ?? [])]).slice(0, 8)
  if (sports.status === 'fulfilled' && others.status === 'fulfilled') cache.set(key, places)
  return places
}

async function searchSportsPlaces(text, near, signal) {
  const ask = (q) => askPhoton(q, near, { signal, sports: true })
  const found = await ask(text)
  const words = text.split(/\s+/)
  // "Starfire Sports" is mapped as "Starfire Athletic Center". A street address keeps all its words.
  if (found.length || words.length < 2 || /^\d/.test(text)) return found
  return ask(words.slice(0, -1).join(' '))
}

async function askPhoton(text, near, { signal, sports = false }) {
  const params = new URLSearchParams({ lang: 'en', limit: '5', q: text })
  if (sports) SPORTS_TAGS.forEach((tag) => params.append('osm_tag', tag))
  if (near) {
    params.set('lat', near[0])
    params.set('lon', near[1])
    if (sports) {
      params.set('location_bias_scale', '0.2')
      params.set('zoom', '10')
    }
  }
  const response = await fetch(`https://photon.komoot.io/api/?${params}`, { signal })
  if (!response.ok) throw new Error('Place suggestions are unavailable.')
  return toPlaces(await response.json())
}

const unique = (places) => places.filter((place, index) => places.findIndex((other) => other.label === place.label) === index)
const joinParts = (parts) => parts.filter(Boolean).filter((part, index, all) => all.indexOf(part) === index).join(', ')

export function toPlaces(data) {
  const places = (data?.features ?? []).map(({ geometry, properties = {} }) => {
    const { city, county, housenumber, name, state, street } = properties
    const road = [housenumber, street].filter(Boolean).join(' ')
    const title = name ?? road
    const town = city ?? county
    const label = joinParts([title, town, state])
    return { address: joinParts([name && road, town, state].filter((part) => part !== title)), at: [geometry?.coordinates?.[1], geometry?.coordinates?.[0]], label, name: title || label.split(', ')[0] }
  })
  return unique(places.filter((place) => place.label))
}

// Places already used, most recent first, so home fields are one tap away.
export function getUsedPlaces(schedule = [], query = '') {
  const text = query.trim().toLocaleLowerCase()
  const used = new Map()
  for (const event of [...schedule].sort((first, second) => String(second.date).localeCompare(String(first.date)))) {
    const label = event.location?.trim()
    if (label) used.set(label, used.get(label) ?? event.locationAt ?? null)
  }
  return [...used].map(([label, at]) => ({ at, label })).filter(({ label }) => label.toLocaleLowerCase() !== text && label.toLocaleLowerCase().includes(text)).slice(0, 4)
}

// The last place picked, rounded to about 10 km, so "Lincoln High School" means the local one.
export function rememberNear(at) {
  if (!at?.every(Number.isFinite)) return
  try { globalThis.localStorage?.setItem(NEAR_KEY, JSON.stringify(at.map((value) => Math.round(value * 10) / 10))) } catch { /* storage can be unavailable */ }
}

function readNear() {
  try {
    const near = JSON.parse(globalThis.localStorage?.getItem(NEAR_KEY) ?? 'null')
    return Array.isArray(near) && near.every(Number.isFinite) ? near : null
  } catch {
    return null
  }
}

export const mapsApps = [{ label: 'Apple Maps', value: 'apple' }, { label: 'Google Maps', value: 'google' }]
const MAPS_APP_KEY = 'athlete-reload:maps-app'

export function readMapsApp() {
  try {
    const app = globalThis.localStorage?.getItem(MAPS_APP_KEY)
    return mapsApps.some(({ value }) => value === app) ? app : ''
  } catch {
    return ''
  }
}

export function saveMapsApp(app) {
  try {
    if (app) globalThis.localStorage?.setItem(MAPS_APP_KEY, app)
    else globalThis.localStorage?.removeItem(MAPS_APP_KEY)
  } catch { /* storage can be unavailable */ }
}

export function mapsLink(app, location, at) {
  const point = at?.join(',')
  if (app === 'apple') return `https://maps.apple.com/?q=${encodeURIComponent(point ? location.split(',')[0] : location)}${point ? `&ll=${point}` : ''}`
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(point ?? location)}`
}
