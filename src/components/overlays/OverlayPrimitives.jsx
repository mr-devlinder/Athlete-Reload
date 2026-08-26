import { cloneElement, useId } from 'react'
import {
  autoUpdate,
  flip,
  FloatingFocusManager,
  FloatingOverlay,
  FloatingPortal,
  offset,
  shift,
  size,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from '@floating-ui/react'
import { AppIcon } from '../AppIcon'
import { useOverlayRegistration } from './overlayContext'

function getOverlayId(prefix, providedId, generatedId) {
  return providedId ?? `${prefix}-${generatedId.replaceAll(':', '')}`
}

function FloatingSurface({
  children,
  className = '',
  id: providedId,
  label,
  layer = 'popover',
  matchTriggerWidth = false,
  onOpenChange,
  open,
  parentId,
  placement = 'bottom-start',
  role = 'dialog',
  trigger,
}) {
  const generatedId = useId()
  const id = getOverlayId('overlay', providedId, generatedId)
  const { context, floatingStyles, refs } = useFloating({
    open,
    onOpenChange,
    placement,
    strategy: 'fixed',
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(8),
      flip({ padding: 12 }),
      shift({ padding: 12 }),
      size({
        padding: 12,
        apply({ availableHeight, elements, rects }) {
          Object.assign(elements.floating.style, {
            maxHeight: `${Math.max(160, availableHeight)}px`,
            minWidth: matchTriggerWidth ? `${rects.reference.width}px` : undefined,
          })
        },
      }),
    ],
  })
  const click = useClick(context)
  const dismiss = useDismiss(context, { outsidePressEvent: 'pointerdown' })
  const floatingRole = useRole(context, { role })
  const { getFloatingProps, getReferenceProps } = useInteractions([click, dismiss, floatingRole])

  useOverlayRegistration({ id, layer, onClose: () => onOpenChange(false), open, parentId, returnFocusTo: refs.domReference.current })

  const triggerNode = cloneElement(trigger, getReferenceProps({
    ...trigger.props,
    'aria-expanded': open,
    'aria-controls': open ? id : undefined,
    ref: refs.setReference,
  }))

  return <>
    {triggerNode}
    {open && (
      <FloatingPortal id="athlete-reload-overlays">
        <FloatingFocusManager context={context} initialFocus={-1} modal={false} returnFocus>
          <div
            aria-label={label}
            className={`overlay-popover overlay-layer--${layer} ${className}`.trim()}
            id={id}
            ref={refs.setFloating}
            style={floatingStyles}
            {...getFloatingProps()}
          >
            {children}
          </div>
        </FloatingFocusManager>
      </FloatingPortal>
    )}
  </>
}

export function Menu(props) {
  return <FloatingSurface {...props} layer="popover" role="menu" />
}

export function Popover(props) {
  return <FloatingSurface {...props} layer="popover" />
}

export function ComboboxPopover(props) {
  return <FloatingSurface {...props} layer="popover" matchTriggerWidth role="listbox" />
}

function ModalSurface({
  children,
  className = '',
  description,
  eyebrow,
  id: providedId,
  label,
  layer,
  onClose,
  open,
  parentId,
  showClose = true,
  title,
}) {
  const generatedId = useId()
  const id = getOverlayId(layer, providedId, generatedId)
  const titleId = title ? `${id}-title` : undefined
  const { context, refs } = useFloating({ open, onOpenChange: (nextOpen) => !nextOpen && onClose?.() })
  const dismiss = useDismiss(context, { outsidePressEvent: 'pointerdown' })
  const role = useRole(context, { role: 'dialog' })
  const { getFloatingProps } = useInteractions([dismiss, role])

  useOverlayRegistration({ id, layer, onClose, open, parentId })
  if (!open) return null

  return (
    <FloatingPortal id="athlete-reload-overlays">
      <FloatingOverlay className={`overlay-backdrop overlay-layer--${layer}`}>
        <FloatingFocusManager context={context} returnFocus>
          <section
            aria-describedby={description ? `${id}-description` : undefined}
            aria-label={title ? undefined : label ?? 'Dialog'}
            aria-labelledby={titleId}
            aria-modal="true"
            className={`overlay-surface overlay-surface--${layer} ${className}`.trim()}
            id={id}
            ref={refs.setFloating}
            {...getFloatingProps()}
          >
            {(title || description || eyebrow || onClose) && (
              <header className="overlay-surface__header">
                <div>
                  {eyebrow && <p className="eyebrow">{eyebrow}</p>}
                  {title && <h2 id={titleId}>{title}</h2>}
                  {description && <p id={`${id}-description`}>{description}</p>}
                </div>
                {onClose && showClose && <button aria-label="Close" className="overlay-close" onClick={onClose} type="button"><AppIcon name="close" size={20} /></button>}
              </header>
            )}
            <div className="overlay-surface__body">{children}</div>
          </section>
        </FloatingFocusManager>
      </FloatingOverlay>
    </FloatingPortal>
  )
}

export function Sheet(props) {
  return <ModalSurface {...props} layer="sheet" />
}

export function Dialog(props) {
  return <ModalSurface {...props} layer="dialog" />
}

export function ConfirmDialog({ cancelLabel = 'Cancel', confirmLabel = 'Confirm', destructive = false, onCancel, onConfirm, ...props }) {
  return (
    <ModalSurface {...props} layer="dialog" onClose={onCancel}>
      {props.children}
      <footer className="overlay-confirm__actions">
        <button className="secondary-button" onClick={onCancel} type="button">{cancelLabel}</button>
        <button className={destructive ? 'danger-button' : 'primary-button'} onClick={onConfirm} type="button">{confirmLabel}</button>
      </footer>
    </ModalSurface>
  )
}
