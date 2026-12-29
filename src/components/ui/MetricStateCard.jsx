import { AppIcon } from './AppIcon'

const stateLabels = {
  connected: 'Connected',
  learning: 'Learning',
  stale: 'Needs refresh',
  empty: 'No data yet',
  unsupported: 'Not available',
}

export function MetricStateCard({ action, description, icon = 'pulse', label, state = 'empty', value }) {
  const status = stateLabels[state] ?? stateLabels.empty

  return (
    <article className={`metric-state-card state-${state}`}>
      <header>
        <span className="metric-state-icon"><AppIcon name={icon} size={20} /></span>
        <span className="metric-state-label">{status}</span>
      </header>
      <div>
        <h3>{label}</h3>
        {value != null && <strong>{value}</strong>}
        <p>{description}</p>
      </div>
      {action}
    </article>
  )
}
