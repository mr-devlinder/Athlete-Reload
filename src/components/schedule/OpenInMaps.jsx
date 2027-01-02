import { MapPin } from 'lucide-react'
import { useState } from 'react'
import { mapsApps, mapsLink, readMapsApp, saveMapsApp } from '../../lib/places'

// The first time asks which maps app to use, and remembers it.
export function OpenInMaps({ at, location }) {
  const [app] = useState(readMapsApp)
  const [isAsking, setIsAsking] = useState(false)
  const link = (value, label) => <a className="secondary-button" href={mapsLink(value, location, at)} key={value} onClick={() => saveMapsApp(value)} rel="noreferrer" target="_blank">{label}</a>

  return (
    <div className="event-maps">
      {app ? link(app, <><MapPin aria-hidden="true" size={18} />Open in Maps</>)
        : isAsking ? mapsApps.map(({ label, value }) => link(value, label))
          : <button className="secondary-button" onClick={() => setIsAsking(true)} type="button"><MapPin aria-hidden="true" size={18} />Open in Maps</button>}
    </div>
  )
}
