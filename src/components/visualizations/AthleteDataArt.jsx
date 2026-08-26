import { useId, useState } from 'react'

const palette = {
  coral: '#e9584a',
  green: '#5d9b78',
  amber: '#d49a3a',
  ink: '#191a18',
  muted: '#8b8e88',
}

export function ReadinessRibbon({ data, eventKey = 'event', label = 'Readiness trend', valueKey = 'readiness' }) {
  const valid = data.filter((item) => Number.isFinite(Number(item[valueKey])))
  const [activeIndex, setActiveIndex] = useState(Math.max(0, valid.length - 1))
  const gradientId = useId().replaceAll(':', '')
  const values = valid.map((item) => Number(item[valueKey]))
  const baseline = median(values)
  const spread = Math.max(4, medianAbsoluteDeviation(values) * 1.5)
  const points = makePoints(values, 680, 194, 20, 22, 0, 100)
  const line = smoothPath(points)
  const area = points.length ? `${line} L ${points.at(-1).x} 216 L ${points[0].x} 216 Z` : ''
  const active = valid[activeIndex]

  return (
    <div className="data-art readiness-ribbon">
      <svg aria-label={label} onKeyDown={(event) => moveActive(event, activeIndex, valid.length, setActiveIndex)} role="group" viewBox="0 0 720 250">
        <defs><linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={palette.coral} stopOpacity=".28"/><stop offset="1" stopColor={palette.coral} stopOpacity=".01"/></linearGradient></defs>
        <BaselineBand center={baseline} spread={spread} />
        {[25, 50, 75].map((value) => <line className="data-gridline" key={value} x1="20" x2="700" y1={scoreY(value)} y2={scoreY(value)} />)}
        <path className="data-area" d={area} fill={`url(#${gradientId})`} />
        <path className="data-line readiness-line" d={line} />
        {points.map((point, index) => <g
          aria-label={`${valid[index].label ?? valid[index].date}: ${Math.round(values[index])} out of 100${valid[index][eventKey] ? `, event: ${valid[index][eventKey]}` : ''}`}
          className={index === activeIndex ? 'data-point active' : 'data-point'}
          key={`${valid[index].label ?? valid[index].date}-${index}`}
          onClick={() => setActiveIndex(index)}
          onFocus={() => setActiveIndex(index)}
          role="button"
          tabIndex={0}
        >
          <circle cx={point.x} cy={point.y} r={valid[index][eventKey] ? 7 : 5} />
          {valid[index][eventKey] && <path className="event-pin" d={`M${point.x} ${point.y - 12}v-18l9 5-9 5`} />}
          <text className="data-axis-label" textAnchor="middle" x={point.x} y="240">{valid[index].label ?? valid[index].date}</text>
        </g>)}
      </svg>
      {active && <p className="data-art-readout" aria-live="polite"><span>{active.label ?? active.date}</span><strong>{Math.round(Number(active[valueKey]))}/100</strong>{active[eventKey] && <em>{active[eventKey]}</em>}</p>}
      <AccessibleDataTable columns={[['Date', (item) => item.label ?? item.date], ['Readiness', (item) => `${Math.round(Number(item[valueKey]))}/100`], ['Event', (item) => item[eventKey] || 'None']]} data={valid} label={`${label} data`} />
    </div>
  )
}

export function TrainingDemandRiver({ data, label = 'Training demand river' }) {
  const valid = data.filter((item) => Number.isFinite(Number(item.sessionLoad)))
  const [activeIndex, setActiveIndex] = useState(Math.max(0, valid.length - 1))
  const maximum = Math.max(1, ...valid.map((item) => Number(item.sessionLoad)))
  const step = valid.length > 1 ? 640 / (valid.length - 1) : 0
  const points = valid.map((item, index) => ({ x: 40 + index * step, y: 122, width: 10 + (Number(item.sessionLoad) / maximum) * 42 }))
  const active = valid[activeIndex]
  return <div className="data-art demand-river">
    <svg aria-label={label} onKeyDown={(event) => moveActive(event, activeIndex, valid.length, setActiveIndex)} role="group" viewBox="0 0 720 250">
      <path className="river-bed" d="M30 122 C150 58 250 188 360 122 S570 56 690 122" />
      {points.map((point, index) => <g aria-label={`${valid[index].label}: ${Math.round(valid[index].sessionLoad)} session load units`} className={index === activeIndex ? 'river-marker active' : 'river-marker'} key={`${valid[index].label}-${index}`} onClick={() => setActiveIndex(index)} onFocus={() => setActiveIndex(index)} role="button" tabIndex={0}>
        <line strokeWidth={point.width} x1={point.x} x2={point.x} y1="72" y2="172" />
        <circle cx={point.x} cy="122" r="5" />
        <text className="data-axis-label" textAnchor="middle" x={point.x} y="218">{valid[index].label}</text>
      </g>)}
    </svg>
    {active && <p className="data-art-readout" aria-live="polite"><span>{active.label}</span><strong>{Math.round(active.sessionLoad)} load units</strong><em>Duration × session RPE</em></p>}
    <AccessibleDataTable columns={[['Date', (item) => item.label], ['Session-RPE load', (item) => Math.round(item.sessionLoad)]]} data={valid} label={`${label} data`} />
  </div>
}

export function RecoverySignalBands({ data, label = 'Pain and recovery completion' }) {
  const valid = data.filter((item) => item.pain != null || item.completion != null)
  const [activeIndex, setActiveIndex] = useState(Math.max(0, valid.length - 1))
  const active = valid[activeIndex]
  return <div className="data-art recovery-bands">
    <svg aria-label={label} onKeyDown={(event) => moveActive(event, activeIndex, valid.length, setActiveIndex)} role="group" viewBox="0 0 720 250">
      <text className="band-label" x="20" y="50">Pain</text><text className="band-label" x="20" y="145">Completed</text>
      {valid.map((item, index) => {
        const width = Math.max(36, (660 / Math.max(1, valid.length)) - 8)
        const x = 50 + index * (660 / Math.max(1, valid.length))
        return <g aria-label={`${item.label}: pain ${item.pain == null ? 'not recorded' : `${item.pain / 10} out of 10`}; recovery completion ${item.completion == null ? 'not recorded' : `${item.completion} percent`}`} className={index === activeIndex ? 'signal-band active' : 'signal-band'} key={`${item.label}-${index}`} onClick={() => setActiveIndex(index)} onFocus={() => setActiveIndex(index)} role="button" tabIndex={0}>
          <rect className="pain-band" height="26" rx="13" width={width} x={x} y="62" /><rect className="pain-band-value" height="26" rx="13" width={width * Math.max(0, Math.min(100, Number(item.pain ?? 0))) / 100} x={x} y="62" />
          <rect className="completion-band" height="26" rx="13" width={width} x={x} y="157" /><rect className="completion-band-value" height="26" rx="13" width={width * Math.max(0, Math.min(100, Number(item.completion ?? 0))) / 100} x={x} y="157" />
          <text className="data-axis-label" textAnchor="middle" x={x + width / 2} y="218">{item.label}</text>
        </g>
      })}
    </svg>
    {active && <p className="data-art-readout" aria-live="polite"><span>{active.label}</span><strong>{active.pain == null ? 'Pain not logged' : `${active.pain / 10}/10 pain`}</strong><em>{active.completion == null ? 'Recovery not logged' : `${active.completion}% completed`}</em></p>}
    <AccessibleDataTable columns={[['Date', (item) => item.label], ['Pain', (item) => item.pain == null ? 'Not recorded' : `${item.pain / 10}/10`], ['Recovery completion', (item) => item.completion == null ? 'Not recorded' : `${item.completion}%`]]} data={valid} label={`${label} data`} />
  </div>
}

export function FuelingTimeline({ data }) {
  const total = data.reduce((sum, item) => sum + Number(item.calories), 0)
  const [activeIndex, setActiveIndex] = useState(0)
  const active = data[activeIndex]
  let cursor = 28
  return <div className="data-art fueling-timeline">
    <svg aria-label="Fuel logged across the day" onKeyDown={(event) => moveActive(event, activeIndex, data.length, setActiveIndex)} role="group" viewBox="0 0 720 180">
      <line className="fuel-rail" x1="28" x2="692" y1="78" y2="78" />
      {data.map((item, index) => {
        const width = total ? Math.max(54, (Number(item.calories) / total) * 590) : 54
        const x = cursor
        cursor += width + 8
        return <g aria-label={`${item.name}: ${item.calories} calories logged`} className={index === activeIndex ? 'fuel-block active' : 'fuel-block'} key={item.name} onClick={() => setActiveIndex(index)} onFocus={() => setActiveIndex(index)} role="button" tabIndex={0}>
          <rect height="52" rx="16" width={Math.min(width, 630)} x={x} y="52" />
          <text textAnchor="middle" x={x + Math.min(width, 630) / 2} y="82">{item.name}</text>
          <text className="fuel-value" textAnchor="middle" x={x + Math.min(width, 630) / 2} y="122">{item.calories}</text>
        </g>
      })}
    </svg>
    {active && <p className="data-art-readout" aria-live="polite"><span>{active.name}</span><strong>{active.calories} calories logged</strong><em>{total ? `${Math.round(active.calories / total * 100)}% of logged energy` : 'No energy logged'}</em></p>}
    <AccessibleDataTable columns={[['Meal', (item) => item.name], ['Logged energy', (item) => `${item.calories} calories`]]} data={data} label="Fuel logged by meal" />
  </div>
}

function BaselineBand({ center, spread }) {
  if (!Number.isFinite(center)) return null
  const upper = scoreY(Math.min(100, center + spread))
  const lower = scoreY(Math.max(0, center - spread))
  return <g aria-hidden="true"><rect className="baseline-band" height={Math.max(1, lower - upper)} rx="9" width="680" x="20" y={upper} /><line className="baseline-center" x1="20" x2="700" y1={scoreY(center)} y2={scoreY(center)} /></g>
}

function AccessibleDataTable({ columns, data, label }) {
  return <details className="data-art-table"><summary>View accessible data</summary><div className="data-table-scroll"><table><caption>{label}</caption><thead><tr>{columns.map(([heading]) => <th key={heading} scope="col">{heading}</th>)}</tr></thead><tbody>{data.map((item, index) => <tr key={`${label}-${index}`}>{columns.map(([heading, render]) => <td key={heading}>{render(item)}</td>)}</tr>)}</tbody></table></div></details>
}

function makePoints(values, width, height, startX, startY, minimum, maximum) {
  const step = values.length > 1 ? width / (values.length - 1) : 0
  return values.map((value, index) => ({ x: startX + index * step, y: startY + height - ((Math.max(minimum, Math.min(maximum, value)) - minimum) / (maximum - minimum)) * height }))
}

function scoreY(value) { return 216 - (Math.max(0, Math.min(100, value)) / 100) * 194 }

function smoothPath(points) {
  if (!points.length) return ''
  if (points.length === 1) return `M${points[0].x} ${points[0].y}`
  return points.slice(1).reduce((path, point, index) => {
    const previous = points[index]
    const midpoint = (previous.x + point.x) / 2
    return `${path} C${midpoint} ${previous.y},${midpoint} ${point.y},${point.x} ${point.y}`
  }, `M${points[0].x} ${points[0].y}`)
}

function median(values) {
  if (!values.length) return Number.NaN
  const ordered = values.slice().sort((first, second) => first - second)
  const middle = Math.floor(ordered.length / 2)
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2
}

function medianAbsoluteDeviation(values) {
  const center = median(values)
  return median(values.map((value) => Math.abs(value - center))) || 0
}

function moveActive(event, activeIndex, length, setActiveIndex) {
  if (!length) return
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  if (event.key === 'Home') setActiveIndex(0)
  else if (event.key === 'End') setActiveIndex(length - 1)
  else setActiveIndex((activeIndex + (event.key === 'ArrowRight' ? 1 : -1) + length) % length)
}
