import { useEffect, useState } from 'react'
import { searchLocations } from '../../lib/weather'
import { ComboboxPopover } from '../ui/overlays/OverlayPrimitives'

const TYPING_PAUSE_MS = 250

// Suggests towns, but whatever is typed is what gets saved.
export function LocationField({ onChange, parentId, value = '' }) {
  const [suggestions, setSuggestions] = useState([])
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    const query = value.trim()
    if (!isOpen || !query) return undefined
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        setSuggestions(await searchLocations(query, { signal: controller.signal }))
      } catch (error) {
        if (error.name !== 'AbortError') setSuggestions([])
      }
    }, TYPING_PAUSE_MS)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [isOpen, value])

  function type(text) {
    setSuggestions([])
    setIsOpen(true)
    onChange(text)
  }

  function choose(label) {
    setSuggestions([])
    setIsOpen(false)
    onChange(label)
  }

  return (
    <div className="compact-field city-autocomplete">
      <span id={`${parentId}-location`}>Location</span>
      <ComboboxPopover
        label="Location suggestions"
        onOpenChange={setIsOpen}
        open={isOpen && suggestions.length > 0}
        parentId={parentId}
        placement="bottom-start"
        trigger={<input aria-autocomplete="list" aria-labelledby={`${parentId}-location`} autoComplete="off" onChange={(event) => type(event.target.value)} placeholder="Field, school or city" value={value} />}
      >
        <div className="city-suggestions" role="listbox">
          {suggestions.map((city) => <button key={city.id} onClick={() => choose(city.label)} onMouseDown={(event) => event.preventDefault()} role="option" type="button">{city.label}</button>)}
        </div>
      </ComboboxPopover>
    </div>
  )
}
