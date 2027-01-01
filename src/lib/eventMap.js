import { Map, Marker, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { recolorStyle } from './mapStyle'

setWorkerUrl(workerUrl)

const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'

export async function drawMap(container, [lat, lon]) {
  const response = await fetch(STYLE_URL)
  if (!response.ok) throw new Error('The map is unavailable.')
  const tokens = getComputedStyle(document.documentElement)
  const token = (name) => tokens.getPropertyValue(name).trim()
  const style = recolorStyle(await response.json(), {
    building: token('--map-building'),
    label: token('--ar-ink-soft'),
    land: token('--map-land'),
    park: token('--map-park'),
    road: token('--map-road'),
    water: token('--map-water'),
  })
  const map = new Map({ attributionControl: { compact: false }, center: [lon, lat], container, interactive: false, style, zoom: 14 })
  new Marker({ color: token('--ar-accent') }).setLngLat([lon, lat]).addTo(map)
  return map
}
