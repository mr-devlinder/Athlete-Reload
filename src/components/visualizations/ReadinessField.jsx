import { useMemo, useState } from 'react'

const fallbackDomains = [
  ['sleep', 'Sleep'],
  ['subjective', 'How you feel'],
  ['musculoskeletal', 'Movement'],
  ['load', 'Training demand'],
  ['physiology', 'Physiology'],
  ['resources', 'Fuel support'],
  ['health', 'Health'],
]

const stateColor = {
  supportive: '#5d9b78',
  slightly_compromised: '#d49a3a',
  substantially_compromised: '#df594f',
  unknown: '#a7aaa4',
}

export function ReadinessField({ domains = [], eventName }) {
  const normalized = useMemo(() => fallbackDomains.map(([id, label]) => {
    const domain = domains.find((item) => item.id === id)
    return {
      confidence: Number(domain?.confidence ?? 0),
      id,
      label: domain?.label ?? label,
      message: domain?.messages?.[0] ?? domain?.limitation ?? 'More information is needed before this domain can influence guidance.',
      state: domain?.state ?? 'unknown',
    }
  }), [domains])
  const [activeId, setActiveId] = useState(normalized.find((domain) => domain.state !== 'unknown')?.id ?? 'sleep')
  const active = normalized.find((domain) => domain.id === activeId) ?? normalized[0]

  return (
    <div className="readiness-field">
      <svg aria-labelledby="readiness-field-title readiness-field-description" role="img" viewBox="0 0 520 300">
        <title id="readiness-field-title">Readiness domain field for {eventName}</title>
        <desc id="readiness-field-description">Seven interactive rings show domain state. Ring length represents confidence, and color represents supportive, constrained, or unavailable information.</desc>
        <g className="readiness-field-lines" aria-hidden="true">
          <rect height="246" rx="22" width="466" x="27" y="27" />
          <path d="M260 27v246M27 150h466" />
          <circle cx="260" cy="150" r="31" />
          <path d="M27 90h58v120H27M493 90h-58v120h58" />
        </g>
        <g className="readiness-orbit" transform="translate(360 150) rotate(-90)">
          {normalized.map((domain, index) => {
            const radius = 28 + index * 12
            const circumference = 2 * Math.PI * radius
            const confidence = Math.max(.12, Math.min(1, domain.confidence || .12))
            return (
              <g
                aria-label={`${domain.label}: ${formatState(domain.state)}, ${Math.round(domain.confidence * 100)} percent confidence`}
                className={domain.id === activeId ? 'active' : ''}
                key={domain.id}
                onFocus={() => setActiveId(domain.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    setActiveId(domain.id)
                  }
                }}
                onMouseEnter={() => setActiveId(domain.id)}
                role="button"
                tabIndex={0}
              >
                <circle className="readiness-orbit-track" cx="0" cy="0" r={radius} />
                <circle
                  className="readiness-orbit-value"
                  cx="0"
                  cy="0"
                  r={radius}
                  stroke={stateColor[domain.state] ?? stateColor.unknown}
                  strokeDasharray={`${circumference * confidence} ${circumference}`}
                />
              </g>
            )
          })}
        </g>
        <g className="readiness-event-marker" aria-hidden="true">
          <path d="M110 118v64" />
          <circle cx="110" cy="150" r="8" />
          <path d="m104 150 4 4 8-10" />
        </g>
      </svg>
      <div className="readiness-field-caption" aria-live="polite">
        <span style={{ '--domain-color': stateColor[active.state] ?? stateColor.unknown }}>{active.label}</span>
        <strong>{formatState(active.state)}</strong>
        <p>{active.message}</p>
      </div>
    </div>
  )
}

function formatState(state) {
  return {
    supportive: 'Supportive',
    slightly_compromised: 'Needs attention',
    substantially_compromised: 'Strong constraint',
    unknown: 'Building context',
  }[state] ?? 'Building context'
}
