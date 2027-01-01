import { useCallback } from 'react'
import { createPortal } from 'react-dom'
import { AppIcon } from '../ui/AppIcon'

// Stays inside the app: from the home screen there's no browser bar to get back with.
export function PainReportView({ html, onClose }) {
  const fill = useCallback((node) => {
    if (node) (node.shadowRoot ?? node.attachShadow({ mode: 'open' })).innerHTML = html
  }, [html])

  return createPortal(
    <div aria-label="Pain report" aria-modal="true" className="report-view" role="dialog">
      <div className="report-view-bar">
        <button className="secondary-button compact-action" onClick={onClose} type="button"><AppIcon name="close" size={18} />Close</button>
        <button className="primary-button compact-action" onClick={() => window.print()} type="button"><AppIcon name="report" size={18} />Print</button>
      </div>
      <div ref={fill} />
    </div>,
    document.body,
  )
}
