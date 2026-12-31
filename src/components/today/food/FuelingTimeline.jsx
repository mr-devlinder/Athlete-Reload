import { useState } from 'react'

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

function AccessibleDataTable({ columns, data, label }) {
  return <details className="data-art-table"><summary>View accessible data</summary><div className="data-table-scroll"><table><caption>{label}</caption><thead><tr>{columns.map(([heading]) => <th key={heading} scope="col">{heading}</th>)}</tr></thead><tbody>{data.map((item, index) => <tr key={`${label}-${index}`}>{columns.map(([heading, render]) => <td key={heading}>{render(item)}</td>)}</tr>)}</tbody></table></div></details>
}

function moveActive(event, activeIndex, length, setActiveIndex) {
  if (!length) return
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  if (event.key === 'Home') setActiveIndex(0)
  else if (event.key === 'End') setActiveIndex(length - 1)
  else setActiveIndex((activeIndex + (event.key === 'ArrowRight' ? 1 : -1) + length) % length)
}
