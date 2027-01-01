import { useEffect, useRef, useState } from 'react'
import { loadStyles } from '../../styles/load'

// The map library is large, so it's only fetched once an event with a place on the map is open.
// If it can't draw, the address and the button beside it still work.
export function EventMap({ at: [lat, lon] }) {
  const container = useRef(null)
  const [hasFailed, setHasFailed] = useState(false)

  useEffect(() => {
    let map
    let isClosed = false
    Promise.all([import('../../lib/eventMap'), loadStyles('map')])
      .then(async ([{ drawMap }]) => {
        if (!isClosed) map = await drawMap(container.current, [lat, lon])
        if (isClosed) map?.remove()
      })
      .catch((error) => {
        console.error(error)
        if (!isClosed) setHasFailed(true)
      })
    return () => {
      isClosed = true
      map?.remove()
      map = undefined
    }
  }, [lat, lon])

  return hasFailed ? null : <div aria-label="Map of this place" className="event-map" ref={container} role="region" />
}
