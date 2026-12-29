import { useMemo, useState } from 'react'
import Body from 'react-muscle-highlighter'
import { bodyPainAreas, createEmptyPainMap } from '../../data/bodyPainMap'

// Same hue, stronger as pain rises.
const severityColors = ['35%', '65%', '100%'].map((amount) => `color-mix(in srgb, var(--ui-danger) ${amount}, var(--ui-surface-soft))`)

export function BodyPainMap({
  affectedMovement,
  details = {},
  hurtsWhen,
  injuryType,
  onChange,
  onDetailsChange,
  painType,
  painTrend,
  value,
}) {
  const painMap = value ?? createEmptyPainMap()
  const [activeIndex, setActiveIndex] = useState(0)
  const activeArea = bodyPainAreas[activeIndex]
  const activeValue = Number(painMap[activeArea.id] ?? 0)
  const activePainScore = Math.max(0, Math.min(10, Math.round(activeValue)))
  const painfulAreas = useMemo(
    () => bodyPainAreas.filter((area) => Number(painMap[area.id] ?? 0) > 0),
    [painMap],
  )

  function updateArea(areaId, severity) {
    onChange({
      ...painMap,
      [areaId]: severity,
    })
  }

  function updateDetail(field, nextValue) {
    onDetailsChange?.({ ...details, [activeArea.id]: { ...(details[activeArea.id] ?? {}), [field]: nextValue } })
  }

  function goNext() {
    setActiveIndex((current) => Math.min(bodyPainAreas.length - 1, current + 1))
  }

  function goPrevious() {
    setActiveIndex((current) => Math.max(0, current - 1))
  }

  function getBodyData(view) {
    return bodyPainAreas
      .filter((area) => area.view === view)
      .map((area) => {
        const severity = Number(painMap[area.id] ?? 0)
        const isActive = area.id === activeArea.id

        if (!isActive && severity <= 0) return null

        return {
          slug: area.slug,
          side: area.side === 'center' ? undefined : area.side,
          styles: {
            fill: isActive ? 'var(--ui-accent)' : getSeverityColor(severity),
            stroke: isActive ? 'var(--ui-ink)' : 'var(--ui-danger)',
            strokeWidth: isActive ? 2 : 1,
          },
        }
      })
      .filter(Boolean)
  }

  function selectBodyPart(part, side, view) {
    const nextIndex = bodyPainAreas.findIndex((area) =>
      area.view === view &&
      area.slug === part.slug &&
      (area.side === 'center' || area.side === side),
    )

    if (nextIndex >= 0) {
      setActiveIndex(nextIndex)
    }
  }

  return (
    <section className="body-pain-map">
      <div className="body-map-heading">
        <div>
          <strong>Body pain map</strong>
          <p>{activeIndex + 1} of {bodyPainAreas.length}: {activeArea.label}</p>
        </div>
        <span>{activePainScore}/10</span>
      </div>

      <div className="body-map-layout">
        <div className={`body-turn-stage ${activeArea.view}`}>
          <div className="body-turner">
            <div className="body-model-face body-model-front" aria-hidden={activeArea.view !== 'front'}>
              <span>Front</span>
              <Body
                border="var(--ui-line-strong)"
                colors={severityColors}
                data={getBodyData('front')}
                defaultFill="var(--ui-surface-soft)"
                defaultStroke="var(--ui-line-strong)"
                defaultStrokeWidth={1}
                gender="male"
                onBodyPartPress={(part, side) => selectBodyPart(part, side, 'front')}
                scale={1.16}
                side="front"
              />
            </div>
            <div className="body-model-face body-model-back" aria-hidden={activeArea.view !== 'back'}>
              <span>Back</span>
              <Body
                border="var(--ui-line-strong)"
                colors={severityColors}
                data={getBodyData('back')}
                defaultFill="var(--ui-surface-soft)"
                defaultStroke="var(--ui-line-strong)"
                defaultStrokeWidth={1}
                gender="male"
                onBodyPartPress={(part, side) => selectBodyPart(part, side, 'back')}
                scale={1.16}
                side="back"
              />
            </div>
          </div>
        </div>

        <div className="body-map-control">
          <label className="compact-field">
            Pain level (0-10)
            <input
              max="10"
              min="0"
              type="number"
              value={activePainScore}
              onChange={(event) => updateArea(activeArea.id, Number(event.target.value))}
            />
          </label>
          <input
            className="pain-percent-slider"
            max="10"
            min="0"
            style={{ '--range-progress': `${activePainScore * 10}%` }}
            type="range"
            value={activePainScore}
            onChange={(event) => updateArea(activeArea.id, Number(event.target.value))}
          />

          <div className="body-map-actions">
            <button className="ghost-close" disabled={activeIndex === 0} onClick={goPrevious} type="button">
              Previous
            </button>
            <button
              className="secondary-button compact-action"
              disabled={activeIndex === bodyPainAreas.length - 1}
              onClick={goNext}
              type="button"
            >
              Next area
            </button>
          </div>

          {activePainScore > 0 && (
            <div className="body-part-pain-details">
              <p className="eyebrow">{activeArea.label} details</p>
              <PainDetailSelect label="What does it feel like?" options={painTypeOptions} value={details[activeArea.id]?.painType ?? painType ?? ''} onChange={(value) => updateDetail('painType', value)} />
              <PainDetailSelect label="When it occurs" options={hurtsWhenOptions} value={details[activeArea.id]?.hurtsWhen ?? hurtsWhen ?? ''} onChange={(value) => updateDetail('hurtsWhen', value)} />
              <PainDetailSelect label="Change since last session" options={painTrendOptions} value={details[activeArea.id]?.painTrend ?? painTrend ?? ''} onChange={(value) => updateDetail('painTrend', value)} />
              <PainDetailSelect label="How much does it affect movement?" options={movementEffectOptions} value={details[activeArea.id]?.movementEffect ?? ''} onChange={(value) => updateDetail('movementEffect', value)} />
              <details className="pain-detail-optional">
                <summary>Add optional context</summary>
                <PainDetailSelect label="Injury type" options={injuryTypeOptions} value={details[activeArea.id]?.injuryType ?? injuryType ?? ''} onChange={(value) => updateDetail('injuryType', value)} />
                <PainDetailSelect label="When did it begin?" options={onsetOptions} value={details[activeArea.id]?.onset ?? ''} onChange={(value) => updateDetail('onset', value)} />
                <PainDetailSelect label="Affected movement" options={affectedMovementOptions} value={details[activeArea.id]?.affectedMovement ?? affectedMovement ?? ''} onChange={(value) => updateDetail('affectedMovement', value)} />
              </details>
            </div>
          )}
        </div>
      </div>

      <div className="pain-area-summary">
        {painfulAreas.length === 0 ? (
          <p>No pain areas selected.</p>
        ) : (
          painfulAreas.slice(0, 5).map((area) => (
            <span key={area.id}>
              {area.label} <strong>{Math.round(Number(painMap[area.id] ?? 0))}/10</strong>
            </span>
          ))
        )}
      </div>
    </section>
  )
}

function PainDetailSelect({ label, onChange, options, value }) {
  const isUnanswered = value === null || value === undefined || value === ''
  const isCustom = !isUnanswered && !options.includes(value)

  return (
    <label className="compact-field pain-detail-select">
      {label}
      <select
        value={isCustom ? 'Other...' : isUnanswered ? '' : value}
        onChange={(event) => onChange(event.target.value === 'Other...' ? '' : event.target.value)}
      >
        <option disabled value="">Choose one</option>
        {options.map((option) => <option key={option}>{option}</option>)}
        <option>Other...</option>
      </select>
      {isCustom && (
        <input
          autoFocus
          className="pain-detail-custom-input"
          placeholder={`Describe ${label.toLowerCase()}`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </label>
  )
}

const injuryTypeOptions = [
  'Muscle strain',
  'Ligament sprain',
  'Tendon irritation',
  'Joint irritation',
  'Impact bruise',
  'Overuse soreness',
  'Cramp',
  'Bone stress',
  'Cut / scrape',
  'Blister',
  'Swelling',
  'Concussion concern',
  'Unknown',
]

const painTypeOptions = [
  'Tight / pulling',
  'Dull ache',
  'Sharp / stabbing',
  'Burning',
  'Throbbing',
  'Pinching',
  'Pressure',
  'Cramping',
  'Shooting',
  'Tingling',
  'Swelling',
  'Instability',
  'Numbness',
  'Headache / dizziness',
]

const hurtsWhenOptions = [
  'At rest',
  'Walking',
  'Jogging',
  'Sprinting',
  'Acceleration',
  'Deceleration',
  'Cutting',
  'Jumping',
  'Landing',
  'Kicking',
  'Throwing',
  'Lifting',
  'Squatting',
  'Twisting',
  'Contact',
  'Headers',
  'Stretching',
  'Bending',
  'Breathing',
  'After activity',
]

const painTrendOptions = ['New', 'Improving', 'Unchanged', 'Worsening']

const onsetOptions = ['Today', 'In the past few days', 'Ongoing']

const movementEffectOptions = [
  'No effect',
  'Noticeable, but I can move',
  'Limits how I move',
  'I cannot perform the movement',
]

const affectedMovementOptions = [
  'None',
  'Running',
  'Jumping',
  'Cutting',
  'Kicking',
  'Throwing',
  'Other sport movement',
]

function getSeverityColor(severity) {
  if (severity >= 7) return severityColors[2]
  if (severity >= 4) return severityColors[1]

  return severityColors[0]
}
