// Repaints OpenFreeMap's grey style in the app's colors.
export function recolorStyle(style, colors) {
  return { ...style, layers: style.layers.map((layer) => ({ ...layer, paint: { ...layer.paint, ...paintFor(layer, colors) } })) }
}

function paintFor({ id, type, 'source-layer': source }, { building, label, land, park, road, water }) {
  if (type === 'background') return { 'background-color': land }
  if (type === 'symbol') return { 'text-color': label, 'text-halo-color': land }
  const isWater = source === 'water' || source === 'waterway'
  if (type === 'fill') {
    const color = isWater ? water : source === 'park' || id.includes('wood') ? park : source === 'building' ? building : land
    return { 'fill-color': color, 'fill-outline-color': color }
  }
  if (type !== 'line') return {}
  const isEdge = source === 'boundary' || id.includes('casing') || id.includes('railway')
  return { 'line-color': isWater ? water : isEdge ? building : road }
}
