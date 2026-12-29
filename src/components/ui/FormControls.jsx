export function Select({ description, label, value, options, onChange }) {
  return (
    <label className="select-field">
      {label}
      {description && <small className="field-description">{description}</small>}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => {
          const optionValue = typeof option === 'object' ? option.value : option
          const optionLabel = typeof option === 'object' ? option.label : option
          return <option key={optionValue} value={optionValue}>{optionLabel}</option>
        })}
      </select>
    </label>
  )
}

function isBlank(value) {
  return value === null || value === undefined || value === '' || !Number.isFinite(Number(value))
}

// Short whole-number scales are one tap each. Longer ranges use a slider.
// Both start blank, so an untouched question is never saved as an answer.
export function Slider(props) {
  const { max, min = 0, step = 1 } = props
  return step === 1 && max - min <= 5 ? <ScaleField {...props} /> : <RangeField {...props} />
}

function FieldHeading({ label, optional, value }) {
  return <span className="slider-field-heading"><strong>{label}{optional && <small> Optional</small>}</strong><b>{value}</b></span>
}

function ScaleField({ description, formatValue, highLabel, label, lowLabel, max, min = 0, onChange, optional = false, unit, value }) {
  const blank = isBlank(value)
  const options = Array.from({ length: max - min + 1 }, (_, index) => min + index)
  return (
    <div aria-label={label} className={`slider-field scale-field${blank ? ' slider-field-unanswered' : ''}`} role="radiogroup">
      <FieldHeading label={label} optional={optional} value={blank ? 'Not answered' : formatValue ? formatValue(Number(value)) : `${Number(value)}${unit ?? ''}`} />
      {description && <small className="field-description">{description}</small>}
      <div className="scale-options">
        {options.map((option) => {
          const selected = !blank && Number(value) === option
          return (
            <button
              aria-checked={selected}
              aria-label={option === min && lowLabel ? lowLabel : option === max && highLabel ? highLabel : String(option)}
              className={selected ? 'active' : ''}
              key={option}
              onClick={() => onChange(selected && optional ? null : option)}
              role="radio"
              type="button"
            >
              {option}
            </button>
          )
        })}
      </div>
      <span className="slider-scale"><small>{lowLabel ?? min}</small><small>{highLabel ?? max}</small></span>
    </div>
  )
}

function RangeField({ description, formatValue, highLabel, label, lowLabel, max, min = 0, onChange, optional = false, step = 1, unit, value }) {
  const blank = isBlank(value)
  const numericValue = blank ? min + Math.round((max - min) / 2 / step) * step : Math.max(min, Math.min(max, Number(value)))
  const progress = blank || max === min ? 0 : ((numericValue - min) / (max - min)) * 100
  const commit = (event) => onChange(Math.max(min, Math.min(max, Number(event.currentTarget.value))))

  return (
    <label className={`slider-field${blank ? ' slider-field-unanswered' : ''}`}>
      <FieldHeading label={label} optional={optional} value={blank ? 'Not answered' : formatValue ? formatValue(numericValue) : `${numericValue}${unit ?? ''}`} />
      {description && <small className="field-description">{description}</small>}
      <input
        aria-valuetext={blank ? 'Not answered' : undefined}
        max={max}
        min={min}
        onChange={commit}
        // Tapping the thumb where it already rests fires no change event, but it is still an answer.
        onPointerUp={blank ? commit : undefined}
        step={step}
        style={{ '--range-progress': `${progress}%` }}
        type="range"
        value={numericValue}
      />
      <span className="slider-scale"><small>{lowLabel ?? min}</small><small>{highLabel ?? max}</small></span>
    </label>
  )
}
