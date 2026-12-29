import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { OverlayContext } from './overlayContext'

const lockLayers = new Set(['sheet', 'dialog', 'alert', 'tour'])

function isRelatedOverlay(left, right) {
  return left.parentId === right.id || right.parentId === left.id || (left.parentId && left.parentId === right.parentId)
}

export function OverlayProvider({ children }) {
  const [stack, setStack] = useState([])
  const previousBodyStyle = useRef(null)

  const register = useCallback((overlay) => {
    setStack((current) => {
      current.forEach((openOverlay) => {
        if (openOverlay.layer === 'popover' && overlay.layer === 'popover' && !isRelatedOverlay(openOverlay, overlay)) {
          queueMicrotask(() => openOverlay.onClose?.())
        }
      })
      return [...current.filter((item) => item.id !== overlay.id), overlay]
    })
    return () => setStack((current) => current.filter((item) => item.id !== overlay.id))
  }, [])

  const lockedCount = stack.filter((item) => lockLayers.has(item.layer)).length
  useEffect(() => {
    if (lockedCount > 0 && !previousBodyStyle.current) {
      previousBodyStyle.current = {
        overflow: document.body.style.overflow,
        paddingRight: document.body.style.paddingRight,
      }
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
      document.body.style.overflow = 'hidden'
      if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`
    }

    if (lockedCount === 0 && previousBodyStyle.current) {
      document.body.style.overflow = previousBodyStyle.current.overflow
      document.body.style.paddingRight = previousBodyStyle.current.paddingRight
      previousBodyStyle.current = null
    }
  }, [lockedCount])

  useEffect(() => () => {
    if (!previousBodyStyle.current) return
    document.body.style.overflow = previousBodyStyle.current.overflow
    document.body.style.paddingRight = previousBodyStyle.current.paddingRight
  }, [])

  const value = useMemo(() => ({
    register,
    stack,
    top: stack.at(-1),
  }), [register, stack])

  return <OverlayContext.Provider value={value}>{children}</OverlayContext.Provider>
}
