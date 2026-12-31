import { useCallback, useRef, useState } from 'react'

// How wide an element is, so a chart can be drawn at its real size.
export function useElementWidth() {
  const [width, setWidth] = useState(0)
  const observer = useRef(null)
  const ref = useCallback((node) => {
    observer.current?.disconnect()
    if (!node) return
    observer.current = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.current.observe(node)
  }, [])
  return [ref, width]
}
