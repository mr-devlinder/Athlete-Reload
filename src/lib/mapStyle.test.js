import { expect, it } from 'vitest'
import { recolorStyle } from './mapStyle'

it('paints land, water, parks, buildings and roads, keeping widths', () => {
  const colors = { building: 'b', label: 't', land: 'l', park: 'p', road: 'r', water: 'w' }
  const layers = [
    { id: 'background', type: 'background' },
    { id: 'water', type: 'fill', 'source-layer': 'water' },
    { id: 'park', type: 'fill', 'source-layer': 'park' },
    { id: 'building', type: 'fill', 'source-layer': 'building' },
    { id: 'highway_minor', type: 'line', 'source-layer': 'transportation', paint: { 'line-width': 2 } },
  ]
  const painted = recolorStyle({ layers }, colors).layers.map((layer) => layer.paint)
  expect(painted.map((paint) => paint['background-color'] ?? paint['fill-color'] ?? paint['line-color'])).toEqual(['l', 'w', 'p', 'b', 'r'])
  expect(painted.at(-1)['line-width']).toBe(2)
})
