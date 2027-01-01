import Body from 'react-muscle-highlighter'
import { bodyPainAreas } from '../../data/bodyPainMap'
import { painLevel } from '../../domain/painTrail'
import { bodyParts } from './bodyFreshnessParts'

// The front figure faces you, so its left is on your right. The library draws it the other way round.
const drawnSide = (area) => {
  if (area.side === 'center') return undefined
  if (area.view === 'back') return area.side
  return area.side === 'left' ? 'right' : 'left'
}

export function BodyFigure({ activeId, freshness, onSelect, scale = 1, severities = {}, view }) {
  const areas = bodyPainAreas.filter((area) => area.view === view)
  const data = areas.flatMap((area) => {
    const severity = Number(severities[area.id]) || 0
    const isActive = area.id === activeId
    if (!isActive && severity <= 0) return []
    return [{
      side: drawnSide(area),
      slug: area.slug,
      styles: {
        fill: isActive ? 'var(--ui-accent)' : `var(--pain-${painLevel(severity)})`,
        // The library outlines both sides of a pair, so the fill alone marks which one.
        stroke: 'var(--ui-line-strong)',
      },
    }]
  })

  // Muscles still tired from training, under anything that hurts.
  const hurting = new Set(data.map((item) => item.slug))
  Object.entries(bodyParts).forEach(([half, slugs]) => {
    const word = freshness?.[half]?.word
    if (!word || word === 'Fresh') return
    slugs.filter((slug) => !hurting.has(slug)).forEach((slug) => data.push({ slug, styles: { fill: `var(--body-${word.toLowerCase()})`, stroke: 'var(--ui-line-strong)' } }))
  })

  function select(part, side) {
    const area = areas.find((item) => item.slug === part.slug && (item.side === 'center' || drawnSide(item) === side))
    if (area) onSelect(area.id)
  }

  return (
    <div className="body-figure">
      <i aria-hidden="true">{view === 'front' ? 'R' : 'L'}</i>
      <Body
        border="var(--ui-line-strong)"
        data={data}
        defaultFill="var(--ui-surface-soft)"
        defaultStroke="var(--ui-line-strong)"
        defaultStrokeWidth={1}
        gender="male"
        onBodyPartPress={select}
        scale={scale}
        side={view}
      />
      <i aria-hidden="true">{view === 'front' ? 'L' : 'R'}</i>
    </div>
  )
}
