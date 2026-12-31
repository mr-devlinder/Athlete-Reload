// A plan in a few lines: how ready, why, and what to do.
export function PlanSummary({ plan, showScore = true, showVerdict = true, correction }) {
  const { todo, why } = plan.message ?? {}
  // Plans saved before this version keep their score and reasons, not their old wording.
  const reasons = plan.message ? [] : (plan.reasons ?? []).map((reason) => (typeof reason === 'string' ? reason : reason.label)).filter(Boolean).slice(0, 3)
  return (
    <div className="plan-summary">
      {showVerdict && <p className={`plan-summary-verdict ${plan.tone ?? ''}`}><strong>{plan.label}</strong>{showScore && !plan.redFlag && plan.score != null && <span>{Math.round(plan.score)} of 100</span>}</p>}
      {plan.headNote && <p role="alert"><strong>{plan.headNote}</strong></p>}
      {correction && <p className="plan-correction">{correction.to}, was {correction.from} when you checked in. {correction.because}</p>}
      {why && <p>{why}</p>}
      {todo && <p className="plan-summary-todo">{todo}</p>}
      {reasons.length > 0 && <ul>{reasons.map((reason) => <li key={reason}>{reason.charAt(0).toUpperCase() + reason.slice(1)}</li>)}</ul>}
    </div>
  )
}
