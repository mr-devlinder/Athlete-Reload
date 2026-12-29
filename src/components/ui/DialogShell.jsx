import { Dialog } from './overlays/OverlayPrimitives'

export function DialogShell({ backdropClassName = '', children, className = '', description, eyebrow, onClose, showClose = true, title, titleId, tone = 'default' }) {
  return <Dialog className={`dialog-shell dialog-shell--${tone} ${backdropClassName} ${className}`.trim()} description={description} eyebrow={eyebrow} id={titleId} onClose={onClose} open showClose={showClose} title={title}>{children}</Dialog>
}
