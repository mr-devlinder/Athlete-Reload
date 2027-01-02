import { useState } from 'react'
import { mapsApps, readMapsApp, saveMapsApp } from '../../lib/places'

export function MapsAppSetting() {
  const [app, setApp] = useState(readMapsApp)
  return (
    <label className="select-field">Open places in
      <select onChange={(event) => { saveMapsApp(event.target.value); setApp(event.target.value) }} value={app}>
        <option value="">Ask me</option>
        {mapsApps.map(({ label, value }) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
  )
}
