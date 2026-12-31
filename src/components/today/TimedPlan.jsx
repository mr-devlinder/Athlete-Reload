import { format } from 'date-fns'
import { useState } from 'react'
import { getTimedCards } from '../../domain/timedCards'
import { AppIcon } from '../ui/AppIcon'

export function TimedPlan({ now, schedule, checkouts, athleteProfile, plan, wellness, onSave }) {
  const { current, later, earlier } = getTimedCards({ now, schedule, checkouts, athleteProfile, plan })
  const [saving, setSaving] = useState(false)
  const date = format(now, 'yyyy-MM-dd')
  const day = wellness?.date === date ? wellness : { date }
  const records = day.mealTiming?.cards ?? {}
  const napKey = `${date}:nap`
  const showLogs = !['During', 'After session', 'Safety'].includes(current.window)
  const showNapLog = showLogs && !current.tasks.some(({ kind }) => kind === 'nap') && !records[napKey]

  async function toggle(key, task, minutes) {
    const cards = { ...records }
    if (cards[key]) delete cards[key]
    else cards[key] = { ...task, minutes, endedAt: new Date().toISOString() }
    setSaving(true)
    try {
      await onSave({ ...day, mealTiming: { ...day.mealTiming, cards } })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="timed-plan">
      <section className="timed-now card" aria-label="Current action">
        <small>{current.window}</small>
        <h2 className="section-title">{current.title}</h2>
        <p>{current.detail.replace(/(\d) g\b/g, '$1\u00a0g')}</p>
        {showLogs && <IntakeTimes day={day} />}
        {current.tasks.map((task) => {
          const key = task.kind === 'nap' ? napKey : `${current.id}:${task.kind}`
          return <Task key={key} task={task} record={records[key]} saving={saving} onToggle={(minutes) => toggle(key, task, minutes)} />
        })}
      </section>
      <Timeline title="Later today" rows={later} />
      {showNapLog && <details className="timed-log">
        <summary>Just woke up? Log a nap</summary>
        <Task task={{ kind: 'nap', label: 'Log my nap' }} saving={saving} onToggle={(minutes) => toggle(napKey, { kind: 'nap', label: 'Nap' }, minutes)} />
      </details>}
      <Timeline title="Earlier today" rows={earlier} />
      {Object.keys(records).length > 0 && <details className="timed-log">
        <summary>Completed today ({Object.keys(records).length})</summary>
        {Object.entries(records).map(([key, item]) => <button key={key} type="button" disabled={saving} onClick={() => toggle(key, item)}>
          {format(new Date(item.endedAt), 'h:mm a')} · {item.label}{item.minutes ? ` · ${item.minutes} min` : ''}<b>Undo</b>
        </button>)}
      </details>}
    </div>
  )
}

function IntakeTimes({ day }) {
  function latest(entries = []) {
    const times = entries.map(({ loggedAt }) => Date.parse(loggedAt)).filter(Number.isFinite)
    return times.length ? format(Math.max(...times), 'h:mm a') : null
  }
  const food = latest(day.nutritionEntries)
  const water = latest(day.mealTiming?.waterEntries)
  if (!food && !water) return null
  return <p aria-live="polite">Last logged: {[food && `food at ${food}`, water && `water at ${water}`].filter(Boolean).join(' · ')}</p>
}

function Task({ task, record, saving, onToggle }) {
  const [minutes, setMinutes] = useState('')
  const nap = task.kind === 'nap' && !record
  return <div className="timed-task">
    {nap && <label>Nap length (min) <input type="number" inputMode="numeric" min="1" max="240" value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label>}
    <button type="button" disabled={saving || (nap && !(Number.isInteger(+minutes) && +minutes > 0 && +minutes <= 240))} aria-pressed={Boolean(record)} onClick={() => onToggle(nap ? +minutes : undefined)}>
      <span>{record && <AppIcon name="check" size={15} />}</span>{task.label}{record?.minutes ? ` · ${record.minutes} min` : ''}
    </button>
  </div>
}

function Timeline({ title, rows }) {
  if (!rows.length) return null
  return <section className="timed-list"><h2>{title}</h2>
    {rows.map(({ time, title: label, detail }) => <details key={`${time}:${label}`}>
      <summary><time>{time}</time><strong>{label}</strong><AppIcon name="chevron" size={16} /></summary>
      <p>{detail}</p>
    </details>)}
  </section>
}
