import { useMemo, useState } from 'react'
import { bodyPainAreas, createEmptyPainMap } from '../../data/bodyPainMap'
import { affectedMovementOptions, hurtsWhenOptions, injuryTypeOptions, movementEffectOptions, onsetOptions, painTrendOptions, painTypeOptions } from '../../data/painOptions'
import { BodyFigure } from './BodyFigure'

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

  function selectArea(id) {
    setActiveIndex(bodyPainAreas.findIndex((area) => area.id === id))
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
            {['front', 'back'].map((view) => (
              <div className={`body-model-face body-model-${view}`} aria-hidden={activeArea.view !== view} key={view}>
                <span>{view === 'front' ? 'Front' : 'Back'}</span>
                <BodyFigure activeId={activeArea.id} onSelect={selectArea} scale={1.16} severities={painMap} view={view} />
              </div>
            ))}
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
