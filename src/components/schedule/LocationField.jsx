import { useEffect, useState } from 'react'
import { getUsedPlaces, rememberNear, searchPlaces } from '../../lib/places'
import { ComboboxPopover } from '../ui/overlays/OverlayPrimitives'

const TYPING_PAUSE_MS = 300

// Places you've used come first, then suggestions. Whatever is typed is what gets saved.
export function LocationField({ onChange, parentId, schedule = [], value = '' }) {
  const [found, setFound] = useState([])
  const [isOpen, setIsOpen] = useState(false)
  const used = getUsedPlaces(schedule, value)
  const suggestions = found.filter((place) => !used.includes(place.label) && place.label !== value)

  useEffect(() => {
    const query = value.trim()
    if (!isOpen || !query) return undefined
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        setFound(await searchPlaces(query, { signal: controller.signal }))
      } catch (error) {
        if (error.name !== 'AbortError') setFound([])
      }
    }, TYPING_PAUSE_MS)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [isOpen, value])

  function choose(label, at) {
    rememberNear(at)
    setFound([])
    setIsOpen(false)
    onChange(label)
  }

  const option = (label, at) => <button key={label} onClick={() => choose(label, at)} onMouseDown={(event) => event.preventDefault()} role="option" type="button">{label}</button>

  return (
    <div className="compact-field city-autocomplete">
      <span id={`${parentId}-location`}>Location</span>
      <ComboboxPopover
        label="Location suggestions"
        onOpenChange={setIsOpen}
        open={isOpen && used.length + suggestions.length > 0}
        parentId={parentId}
        placement="bottom-start"
        trigger={<input aria-autocomplete="list" aria-labelledby={`${parentId}-location`} autoComplete="off" onChange={(event) => { setFound([]); setIsOpen(true); onChange(event.target.value) }} placeholder="Field, school or city" value={value} />}
      >
        <div className="city-suggestions" role="listbox">
          {used.map((label) => option(label))}
          {suggestions.map(({ at, label }) => option(label, at))}
          {suggestions.length > 0 && <small>Places from OpenStreetMap</small>}
        </div>
      </ComboboxPopover>
    </div>
  )
}
