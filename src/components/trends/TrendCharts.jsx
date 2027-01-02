import { useState } from 'react'
import { daysBetween, describeSeverity, painLevel } from '../../domain/painTrail'
import { TrailKey } from '../body/PainTrail'
import { useElementWidth } from '../../hooks/useElementWidth'
import { formatShortDay } from '../../utils/calendarDate'

const left = 34
const hours = (value) => `${Math.round(value * 10) / 10} h`

function ChartCard({ aside, children, empty, id, title }) {
  // A chart with nothing to draw takes no space. The summary above says what's coming.
  if (empty) return null
  return (
    <section aria-labelledby={`trend-${id}`} className={`card trend-card trend-card--${id}`}>
      <header><h2 id={`trend-${id}`}>{title}</h2>{aside}</header>
      {children}
    </section>
  )
}

function DayAxis({ bottom, span, width }) {
  return <>
    <text x={left} y={bottom + 18}>{formatShortDay(span.start)}</text>
    <text textAnchor="end" x={width} y={bottom + 18}>{formatShortDay(span.today)}</text>
  </>
}

export function ReadinessChart({ span, trend }) {
  if (trend.points.length < 3) return <ChartCard empty="Shows up after three check-ins." id="readiness" title="Readiness" />
  return <ReadinessPlot span={span} trend={trend} />
}

function ReadinessPlot({ span, trend }) {
  const [ref, width] = useElementWidth()
  const [pickedId, setPickedId] = useState(null)
  const { normal, points } = trend
  const picked = points.find((point) => point.id === pickedId) ?? points.at(-1)
  const bottom = 132
  const lowest = Math.min(40, ...points.map((point) => Math.floor(point.score / 20) * 20))
  const right = width - 8
  const y = (score) => 10 + (100 - score) / (100 - lowest) * (bottom - 20)
  const total = Math.max(1, daysBetween(span.start, span.today))
  const placed = points.map((point) => {
    const time = Number(point.at.slice(11, 13)) / 24
    return { ...point, x: left + 6 + Math.min(1, (daysBetween(span.start, point.day) + time) / (total + 1)) * (right - left - 6), y: y(point.score) }
  })
  const lines = Array.from({ length: (100 - lowest) / 20 + 1 }, (_, index) => 100 - index * 20)

  function pickNearest(event) {
    const box = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - box.left
    setPickedId(placed.reduce((best, point) => (Math.abs(point.x - x) < Math.abs(best.x - x) ? point : best)).id)
  }

  function step(event) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!move) return
    event.preventDefault()
    const index = points.indexOf(picked) + move
    if (points[index]) setPickedId(points[index].id)
  }

  return (
    <ChartCard
      aside={<div className="chart-key"><span><i className="match-dot" />Game</span>{normal && <span><i className="normal-key" />Your normal</span>}</div>}
      id="readiness"
      title="Readiness"
    >
      <div ref={ref}>
        {width > 0 && <svg aria-label={`Readiness from ${formatShortDay(points[0].day)} to ${formatShortDay(points.at(-1).day)}. Use the arrow keys to read each check-in.`} height={bottom + 22} onClick={pickNearest} onKeyDown={step} role="group" tabIndex={0} width={width}>
          {normal && <rect className="normal-band" height={Math.max(2, y(normal.low) - y(normal.high))} width={right - left} x={left} y={y(normal.high)} />}
          {lines.map((score) => <g key={score}><line className="chart-line" x1={left} x2={right} y1={y(score)} y2={y(score)} /><text x="0" y={y(score) + 4}>{score}</text></g>)}
          {picked && <line className="chart-picked" x1={placed[points.indexOf(picked)].x} x2={placed[points.indexOf(picked)].x} y1="6" y2={y(lowest)} />}
          <polyline className="readiness-path" points={placed.map((point) => `${point.x},${point.y}`).join(' ')} />
          {placed.map((point) => <circle className={`readiness-dot${point.isMatch ? ' match' : ''}`} cx={point.x} cy={point.y} key={point.id} r={(point.isMatch ? 5 : 3.5) + (point === placed[points.indexOf(picked)] ? 2 : 0)} />)}
          <DayAxis bottom={bottom} span={span} width={right} />
        </svg>}
      </div>
      {picked && <div aria-live="polite" className="chart-readout">
        <strong>{formatShortDay(picked.day)}, {picked.title}: {picked.words}, {picked.score}</strong>
        <p>{picked.isOld ? 'Worked out with the old score.' : picked.reasons.length ? `${sentence(picked.reasons.join(', '))}.` : 'Nothing was holding you back.'}{picked.correction ? ` It was ${picked.correction.from} when you checked in. ${picked.correction.because}` : ''}</p>
      </div>}
    </ChartCard>
  )
}

const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1)

export function TrainingChart({ trend }) {
  const [ref, width] = useElementWidth()
  const { bars, groups, unit } = trend
  const bottom = 146
  const right = width - 2
  const most = Math.max(...bars.map((bar) => bar.total))
  const step = most <= 2 ? 1 : most <= 4 ? 2 : most <= 8 ? 4 : most <= 20 ? 5 : Math.ceil(most / 30) * 10
  const top = Math.max(step, Math.ceil(most / step) * step)
  const y = (value) => bottom - value / top * (bottom - 20)
  const slot = (right - left) / bars.length
  const barWidth = Math.min(64, slot * .64)
  const labelEvery = Math.ceil(46 / Math.max(1, slot))

  return (
    <ChartCard aside={<small>{unit}</small>} empty={groups.length ? '' : 'Shows up after your first checkout.'} id="training" title="Training">
      <div ref={ref}>
        {width > 0 && <svg aria-label={`${unit}: ${bars.map((bar) => `${bar.label} ${hours(bar.total)}`).join(', ')}`} height={bottom + 22} role="img" width={width}>
          {Array.from({ length: top / step + 1 }, (_, index) => index * step).map((value) => <g key={value}><line className="chart-line" x1={left} x2={right} y1={y(value)} y2={y(value)} /><text x="0" y={y(value) + 4}>{value ? `${value} h` : 0}</text></g>)}
          {bars.map((bar, index) => {
            const x = left + slot * (index + .5)
            let from = 0
            return (
              <g key={bar.from}>
                {bar.parts.map((value, group) => {
                  if (!value) return null
                  from += value
                  return <rect className={`group-${group}`} height={value / top * (bottom - 20)} key={groups[group]} width={barWidth} x={x - barWidth / 2} y={y(from)} />
                })}
                {bar.total > 0 && slot >= 38 && <text className="chart-value" textAnchor="middle" x={x} y={y(bar.total) - 6}>{hours(bar.total)}</text>}
                {(bars.length - 1 - index) % labelEvery === 0 && <text textAnchor="middle" x={x} y={bottom + 18}>{bar.label}</text>}
              </g>
            )
          })}
        </svg>}
      </div>
      <div className="chart-key">{groups.map((name, index) => <span key={name}><i className={`group-${index}`} />{name}</span>)}</div>
    </ChartCard>
  )
}

export function BodyChart({ areas, span }) {
  const [showAll, setShowAll] = useState(false)
  const shown = showAll ? areas : areas.slice(0, 4)
  return (
    <ChartCard aside={<small>Days it hurt</small>} empty={areas.length ? '' : 'Nothing hurt in this period.'} id="body" title="Body">
      {shown.map((area) => (
        <div className="body-trend" key={area.id}>
          <p>{area.label}<small>{area.hurtDays} {area.hurtDays === 1 ? 'day' : 'days'}</small></p>
          <div aria-label={`${area.label} hurt on ${area.hurtDays} days`} className="trail-strip" role="img">
            {area.cells.map((cell) => <i className={`trail-day${cell.severity == null ? ' unlogged' : ''}`} data-level={painLevel(cell.severity)} key={cell.from} title={`${formatShortDay(cell.from)}: ${describeSeverity(cell.severity)}`} />)}
          </div>
        </div>
      ))}
      <div className="chart-dates"><small>{formatShortDay(span.start)}</small><small>{formatShortDay(span.today)}</small></div>
      <TrailKey />
      {areas.length > 4 && !showAll && <button className="text-button" onClick={() => setShowAll(true)} type="button">Show all {areas.length} areas</button>}
    </ChartCard>
  )
}

export function SleepAndFuelChart({ carbs, sleep, span }) {
  const grams = (value) => `${Math.round(value / 5) * 5} g`
  return (
    <ChartCard empty={sleep.count + carbs.count ? '' : 'Shows up once you log sleep at a check-in or food on Today.'} id="fuel" title="Sleep and fuel">
      <AmountBars format={hours} name="Sleep" none="Add your sleep at a check-in to see it here." span={span} trend={sleep} />
      <AmountBars format={grams} name="Carbs" none="Log food on Today to see it here." span={span} trend={carbs} />
      <div className="chart-dates"><small>{formatShortDay(span.start)}</small><small>{formatShortDay(span.today)}</small></div>
    </ChartCard>
  )
}

function AmountBars({ format: show, name, none, span, trend }) {
  const { bars, count, normal, recent } = trend
  const top = Math.max(1, normal ?? 0, ...bars.map((bar) => bar.value ?? 0)) * 1.05
  const caption = [recent == null ? '' : `${show(recent)} ${span.recentName}`, normal == null ? '' : `usually ${show(normal)}`].filter(Boolean).join(', ')
  return (
    <div className={`amount-bars amount-bars--${name.toLowerCase()}`}>
      <p>{name}<small>{count ? caption : none}</small></p>
      {count > 0 && (
        <div aria-label={`${name}: ${caption}`} className="amount-bars-plot" role="img">
          {bars.map((bar) => <i key={bar.from} style={{ height: `${(bar.value ?? 0) / top * 100}%` }} title={bar.value == null ? undefined : `${formatShortDay(bar.from)}: ${show(bar.value)}`} />)}
          {normal != null && <b style={{ bottom: `${normal / top * 100}%` }} />}
        </div>
      )}
    </div>
  )
}
