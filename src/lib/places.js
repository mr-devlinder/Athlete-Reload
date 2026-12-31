// Place suggestions from Photon, a free search of OpenStreetMap: towns, but also fields,
// schools and gyms. It can be slow or away, so nothing in the app depends on an answer.
const NEAR_KEY = 'athlete-reload:near'
const cache = new Map()

export async function searchPlaces(query, { signal } = {}) {
  const text = query?.trim()
  if (!text || text.length < 3) return []
  const near = readNear()
  const key = `${text.toLocaleLowerCase()}|${near?.join(',') ?? ''}`
  if (cache.has(key)) return cache.get(key)

  const params = new URLSearchParams({ lang: 'en', limit: '6', q: text })
  if (near) {
    params.set('lat', near[0])
    params.set('lon', near[1])
  }
  const response = await fetch(`https://photon.komoot.io/api/?${params}`, { signal })
  if (!response.ok) throw new Error('Place suggestions are unavailable.')
  const places = toPlaces(await response.json())
  cache.set(key, places)
  return places
}

export function toPlaces(data) {
  const places = (data?.features ?? []).map(({ geometry, properties = {} }) => {
    const { city, county, name, state } = properties
    const label = [name, city ?? county, state].filter(Boolean).filter((part, index, parts) => parts.indexOf(part) === index).join(', ')
    return { at: [geometry?.coordinates?.[1], geometry?.coordinates?.[0]], label }
  })
  return places.filter((place, index) => place.label && places.findIndex((other) => other.label === place.label) === index)
}

// Places already used, most recent first, so home fields are one tap away.
export function getUsedPlaces(schedule = [], query = '') {
  const text = query.trim().toLocaleLowerCase()
  const used = schedule.filter((event) => event.location?.trim()).sort((first, second) => String(second.date).localeCompare(String(first.date))).map((event) => event.location.trim())
  return [...new Set(used)].filter((place) => place.toLocaleLowerCase() !== text && place.toLocaleLowerCase().includes(text)).slice(0, 4)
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

export const mapLink = (location) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`
