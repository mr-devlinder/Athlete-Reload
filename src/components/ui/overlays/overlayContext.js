import { createContext, useContext, useEffect, useRef } from 'react'

export const OverlayContext = createContext(null)

export function useOverlayStack() {
  const context = useContext(OverlayContext)
  if (!context) throw new Error('Overlay primitives must be rendered inside OverlayProvider.')
  return context
}

export function useOverlayRegistration({ id, layer, onClose, open, parentId, returnFocusTo }) {
  const { register } = useOverlayStack()
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return undefined
    return register({
      id,
      layer,
      onClose: () => onCloseRef.current?.(),
      parentId,
      returnFocusTo,
    })
  }, [id, layer, open, parentId, register, returnFocusTo])
}
