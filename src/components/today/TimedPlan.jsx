import { format } from 'date-fns'
import { getTimedCards } from '../../domain/timedCards'
import { AppIcon } from '../ui/AppIcon'

export function TimedPlan({ history, now, schedule, checkouts, athleteProfile, plan, wellness }) {
  const { current, later, earlier } = getTimedCards({ history, now, schedule, checkouts, athleteProfile, plan })
  const day = wellness?.date === format(now, 'yyyy-MM-dd') ? wellness : {}
  const showLogs = !['During', 'After session', 'Safety'].includes(current.window)

  return (
    <div className="timed-plan">
      <section className="timed-now card" aria-label="Current action">
        <small>{current.window}</small>
        <h2 className="section-title">{current.title}</h2>
        <p>{current.detail.replace(/(\d) g\b/g, '$1\u00a0g')}</p>
        {showLogs && <IntakeTimes day={day} />}
      </section>
      <Timeline title="Later today" rows={later} />
      <Timeline title="Earlier today" rows={earlier} />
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

function Timeline({ title, rows }) {
  if (!rows.length) return null
  return <section className="timed-list"><h2>{title}</h2>
    {rows.map(({ time, title: label, detail }) => <details key={`${time}:${label}`}>
      <summary><time>{time}</time><strong>{label}</strong><AppIcon name="chevron" size={16} /></summary>
      <p>{detail}</p>
    </details>)}
  </section>
}
