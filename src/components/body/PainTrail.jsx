import { useState } from 'react'
import { describeSeverity, getRecentDays, painLevel, shiftDay } from '../../domain/painTrail'
import { formatShortDay } from '../../utils/calendarDate'
import { AppIcon } from '../ui/AppIcon'

function TrailStrip({ days, label, today, trail }) {
  return (
    <div aria-label={label} className="trail-strip" role="img">
      {days.map((day) => {
        const severity = trail.severityOn(day)
        return <i className={`trail-day${severity == null ? ' unlogged' : ''}${day === today ? ' today' : ''}`} data-level={painLevel(severity)} key={day} title={`${formatShortDay(day)}: ${describeSeverity(severity)}`} />
      })}
    </div>
  )
}

export function TrailRow({ onOpen, today, trail }) {
  const note = trail.current > 0
    ? trail.hurtCount > 0
      ? `${trail.hurtCount} of the last 14 days, first on ${formatShortDay(trail.runStart)}`
      : `Last hurt on ${formatShortDay(trail.lastHurt)}`
    : `Settled, last hurt on ${formatShortDay(trail.lastHurt)}`
  return (
    <button className="trail-row" onClick={onOpen} type="button">
      <span className="trail-row-name">{trail.label}<AppIcon name="chevron" size={18} /></span>
      <TrailStrip days={getRecentDays(today)} label={note} today={today} trail={trail} />
      <small>{note}</small>
      {trail.ongoing && <small className="trail-ongoing">This has been going on for a while. Worth showing your trainer.</small>}
    </button>
  )
}

export function TrailKey({ children }) {
  return (
    <div className="chart-key">
      <span><i className="trail-day" data-level="0" />No pain</span>
      <span><i className="trail-day" data-level="1" /><i className="trail-day" data-level="2" /><i className="trail-day" data-level="4" />Hurt more</span>
      <span><i className="trail-day unlogged" />Not logged</span>
      {children}
    </div>
  )
}

export function AskAboutToday({ onChange, onLog, today, trails }) {
  const [saving, setSaving] = useState('')

  async function answer(trail, severity) {
    setSaving(trail.id)
    await onLog({ areaId: trail.id, severity })
    setSaving('')
  }

  return (
    <div className="card pain-ask">
      {trails.map((trail) => (
        <div key={trail.id}>
          <h2>{trail.label} today?<span>{trail.current}/10 {trail.lastHurt === shiftDay(today, -1) ? 'yesterday' : `on ${formatShortDay(trail.lastHurt)}`}</span></h2>
          <div>
            <button className="pain-ask-same" disabled={saving === trail.id} onClick={() => answer(trail, trail.current)} type="button">Same</button>
            <button disabled={saving === trail.id} onClick={() => onChange(trail.id)} type="button">Changed</button>
            <button disabled={saving === trail.id} onClick={() => answer(trail, 0)} type="button">Gone</button>
          </div>
        </div>
      ))}
    </div>
  )
}
