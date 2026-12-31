import { Dialog } from '../ui/overlays/OverlayPrimitives'
import { PlanSummary } from './PlanSummary'

// Shown once, right after a check-in or checkout is saved.
export function PlanDialog({ onClose, plan, title }) {
  return (
    <Dialog className="plan-dialog" onClose={onClose} open title={title}>
      <PlanSummary plan={plan} showScore={plan.readinessVersion != null} />
      <button className="primary-button" onClick={onClose} type="button">Back to Today</button>
    </Dialog>
  )
}
