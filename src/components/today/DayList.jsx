import { readinessLine } from '../../app/helpers/chain'
import { getEventDetails } from '../../domain/events/eventDetails'

const actionLabels = { checkout: 'Check out', pain: 'Log what hurts', routine: 'Start a routine' }
const labelFor = (action) => (action.type === 'log' ? `Log ${action.meal === 'Snack' ? 'a snack' : action.meal.toLowerCase()}` : actionLabels[action.type])

export function NowCard({ card, onAction }) {
  return (
    <section aria-label="Now" className={`now-card card${card.isSafety ? ' safety' : ''}`} role={card.isSafety ? 'alert' : undefined}>
      <h2>{card.title}</h2>
      <p>{card.detail.replace(/(\d) g\b/g, '$1\u00a0g')}</p>
      {card.action && <button className="secondary-button" onClick={() => onAction(card.action)} type="button">{labelFor(card.action)}</button>}
      {card.action?.type === 'log' && <button className="text-button" onClick={() => onAction({ type: 'recipes' })} type="button">See good picks</button>}
    </section>
  )
}

export function DayList({ chain, headlineId, onAction, rows, title }) {
  if (!rows.length) return null
  return (
    <section className="day-list">
      <h2 className="section-title">{title}</h2>
      <ol>
        {rows.map((row) => (
          <li key={row.id}>
            <time dateTime={new Date(row.at).toISOString()}>{row.time}</time>
            <div>
              <strong>{row.title}</strong>
              {/* The top card already shows its own event's details. */}
              {row.event && row.event.id !== headlineId && <p>{getEventDetails(row.event)}</p>}
              {row.event && row.event.id !== headlineId && chain.get(row.event.id)?.plan && <p className="day-list-readiness">{readinessLine(chain.get(row.event.id))}</p>}
              {row.detail && <p>{row.detail}</p>}
            </div>
            {row.action && <button className="text-button" onClick={() => onAction(row.action)} type="button">{labelFor(row.action)}</button>}
          </li>
        ))}
      </ol>
    </section>
  )
}
