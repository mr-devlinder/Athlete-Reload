import { format } from 'date-fns'
import { useState } from 'react'
import { fluidOuncesToMilliliters, formatHydration } from '../../../utils/units'
import { usualWaterAmount } from './usualWater'

// One button for the amount they usually drink, and everything else behind "Other amount".
export function WaterCard({ goalMl, history, isToday, loggedMl, onChange, onTime, time, unitSystem }) {
  const [isOpen, setIsOpen] = useState(false)
  const [custom, setCustom] = useState('')
  const isMetric = unitSystem === 'metric'
  const unit = isMetric ? 'mL' : 'oz'
  const usual = usualWaterAmount(history, unitSystem)
  const others = (isMetric ? [250, 500, 750] : [8, 16, 24]).filter((amount) => amount !== usual)
  const hasLogs = Number(loggedMl) >= 1
  const percent = Math.min(100, Math.round((Number(loggedMl ?? 0) / goalMl) * 100))
  const change = (amount) => onChange(isMetric ? amount : fluidOuncesToMilliliters(amount))

  return (
    <section aria-label="Water" className="card water-card">
      <div aria-label="Water logged" aria-valuemax="100" aria-valuemin="0" aria-valuenow={percent} className="water-fill" role="progressbar" style={{ height: `${percent}%` }} />
      <p className="water-total"><strong>{hasLogs ? formatHydration(loggedMl, unitSystem) : 'No water yet'}</strong> of about {formatHydration(goalMl, unitSystem)}</p>
      <div className="water-actions">
        <button className="primary-button" onClick={() => change(usual)} type="button">+ {usual} {unit}</button>
        <button aria-expanded={isOpen} className="secondary-button" onClick={() => setIsOpen((current) => !current)} type="button">Other amount</button>
      </div>
      {isOpen && <div className="water-other">
        <div className="water-actions">
          {others.map((amount) => <button className="secondary-button" key={amount} onClick={() => change(amount)} type="button">+ {amount} {unit}</button>)}
        </div>
        <form className="water-custom" onSubmit={(event) => { event.preventDefault(); if (Number(custom) > 0) change(Number(custom)); setCustom('') }}>
          <input aria-label={`Amount in ${unit}`} inputMode="decimal" min="1" onChange={(event) => setCustom(event.target.value)} placeholder={unit} type="number" value={custom} />
          <button className="secondary-button" disabled={!(Number(custom) > 0)} type="submit">Add</button>
          <button className="secondary-button" disabled={!(Number(custom) > 0) || !hasLogs} onClick={() => { change(-Number(custom)); setCustom('') }} type="button">Remove</button>
        </form>
        {time == null
          ? <button className="text-button" onClick={() => onTime(format(new Date(), 'HH:mm'))} type="button">{isToday ? 'Drank it earlier?' : 'Set the time'}</button>
          : <label className="serving-field">When did you drink it?<input onChange={(event) => onTime(event.target.value)} type="time" value={time} /></label>}
      </div>}
    </section>
  )
}
