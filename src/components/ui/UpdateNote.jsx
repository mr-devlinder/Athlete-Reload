import { useEffect } from 'react'
import { AppIcon } from './AppIcon'

const SHOWN_FOR_MS = 60 * 60_000

// What just changed about the day, until it's closed or replaced.
export function UpdateNote({ onClose, onUndo, update }) {
  useEffect(() => {
    if (!update) return undefined
    const timer = window.setTimeout(onClose, Math.max(0, update.at + SHOWN_FOR_MS - Date.now()))
    return () => window.clearTimeout(timer)
  }, [onClose, update])

  return (
    <div aria-live="polite" className="update-note-area">
      {update && (
        <div className="update-note">
          <p>{update.text}</p>
          {update.undo && <button className="text-button" onClick={() => onUndo(update.undo)} type="button">Undo</button>}
          <button aria-label="Close" className="update-note-close" onClick={onClose} type="button"><AppIcon name="close" size={18} /></button>
        </div>
      )}
    </div>
  )
}
