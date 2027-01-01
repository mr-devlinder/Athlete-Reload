import { useState } from 'react'
import { bodyPainAreas } from '../../data/bodyPainMap'
import { hurtsWhenOptions, injuryTypeOptions, movementEffectOptions, painTrendOptions, painTypeOptions } from '../../data/painOptions'
import { Chips } from '../ui/Chips'
import { BodyFigure } from './BodyFigure'

const views = [{ label: 'Front', value: 'front' }, { label: 'Back', value: 'back' }]
const isSore = (severity) => Number(severity) > 0

// Does anything hurt, where, and the few things that decide whether it's safe.
export function PainQuestion({ concern, details = {}, label = 'Anything hurting?', onChange, value = {} }) {
  const painful = bodyPainAreas.filter((area) => isSore(value[area.id]))
  const [activeId, setActiveId] = useState(painful[0]?.id ?? '')
  const active = bodyPainAreas.find((area) => area.id === activeId)
  const [view, setView] = useState(active?.view ?? 'front')
  const detail = details[activeId] ?? {}

  const choose = (id) => {
    setActiveId(id)
    setView(bodyPainAreas.find((area) => area.id === id)?.view ?? view)
  }
  const setDetail = (field, next) => onChange({ painDetails: { ...details, [activeId]: { ...detail, [field]: next || undefined } } })

  return (
    <div className="pain-question">
      <Chips label={label} onChange={(next) => onChange({ painConcern: next === '' ? null : next, ...(next === false ? { painDetails: {}, painMap: {} } : {}) })} options={[{ label: 'No', value: false }, { label: 'Yes', value: true }]} value={concern} />
      {concern && (
        <div className="pain-picker">
          <div className="pain-picker-figure">
            <Chips label="Side of the body" onChange={(next) => next && setView(next)} options={views} showLabel={false} value={view} />
            <BodyFigure activeId={activeId} onSelect={choose} severities={value} view={view} />
          </div>
          <div className="pain-picker-area">
            <label>Where?
              <select onChange={(event) => choose(event.target.value)} value={activeId}>
                <option disabled value="">Tap the body or choose</option>
                {bodyPainAreas.map((area) => <option key={area.id} value={area.id}>{area.label}{isSore(value[area.id]) ? `, ${value[area.id]} of 10` : ''}</option>)}
              </select>
            </label>
            {active && (
              <>
                <fieldset>
                  <legend>How bad is it?</legend>
                  <div className="log-pain-scale">
                    {Array.from({ length: 11 }, (_, severity) => <button aria-pressed={severity > 0 && Number(value[activeId]) === severity} key={severity} onClick={() => onChange({ painMap: { ...value, [activeId]: severity } })} type="button">{severity}</button>)}
                  </div>
                  <p><span>No pain</span><span>Worst</span></p>
                </fieldset>
                {isSore(value[activeId]) && (
                  <>
                    <Pick label="What does it feel like?" onChange={(next) => setDetail('painType', next)} options={painTypeOptions} value={detail.painType} />
                    <Chips label="Does it change how you move?" onChange={(next) => setDetail('movementEffect', next)} options={movementEffectOptions} value={detail.movementEffect} />
                    <details>
                      <summary>Add more, if you know it</summary>
                      <div>
                        <Pick label="When does it hurt?" onChange={(next) => setDetail('hurtsWhen', next)} options={hurtsWhenOptions} value={detail.hurtsWhen} />
                        <Pick label="Since last time" onChange={(next) => setDetail('painTrend', next)} options={painTrendOptions} value={detail.painTrend} />
                        <Pick label="What kind of injury?" onChange={(next) => setDetail('injuryType', next)} options={injuryTypeOptions} value={detail.injuryType} />
                      </div>
                    </details>
                  </>
                )}
              </>
            )}
            {painful.length > 1 && <p className="pain-picker-list">{painful.map((area) => `${area.label} ${value[area.id]}`).join(', ')}</p>}
          </div>
        </div>
      )}
    </div>
  )
}

function Pick({ label, onChange, options, value = '' }) {
  return (
    <label>{label}
      <select onChange={(event) => onChange(event.target.value)} value={value}>
        <option value="">Choose one</option>
        {/* Something typed in before this became a list. */}
        {value && !options.includes(value) && <option>{value}</option>}
        {options.map((option) => <option key={option}>{option}</option>)}
      </select>
    </label>
  )
}
