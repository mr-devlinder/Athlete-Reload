import { format, parseISO } from 'date-fns'
import { getRecoveryPriorities } from '../../../domain/recovery/recoveryPlanPresentation'
import { AppIcon } from '../../ui/AppIcon'
import { formatCheckoutDate } from './recoveryRecords'

export function RecoveryPlanPanel({ checkout, event, loading, onGenerate, onViewMobility, plan, status }) {
  const sections = plan?.reportSections ?? []
  const priorities = getRecoveryPriorities(plan)
  const detailSections = sections.filter((section) => section.id !== 'recovery-priorities')
  const actionWindows = priorities.length ? [
    { label: 'Do now', items: priorities.slice(0, 1), tone: 'now' },
    { label: 'Coming up', items: priorities.length > 2 ? priorities.slice(1, -1) : [], tone: 'soon' },
    { label: 'Before the next session', items: priorities.length > 1 ? priorities.slice(-1) : [], tone: 'next' },
  ] : []
  return <div className="recovery-plan-stack">
    {checkout && !plan && <CheckoutContext checkout={checkout} event={event} />}
    {!plan && <section className="recovery-plan-launch glass-panel"><div><p className="eyebrow">Recovery plan</p><h2>{checkout ? 'Turn your checkout into near-term priorities.' : 'Complete checkout to build a recovery plan.'}</h2><p>Fuel, fluids, sleep, symptom monitoring, and the next event belong here. Physical routines live in Mobility.</p>{status === 'error' && <p className="recovery-error" role="status">Your checkout is saved, but the plan could not be saved. Check your connection and try again.</p>}</div><button className="primary-button" disabled={!checkout || loading} onClick={onGenerate} type="button">{loading ? 'Building…' : 'Build recovery plan'}</button></section>}
    {plan && <section className="recovery-plan-panel recovery-plan-only glass-panel"><header><div><p className="eyebrow"><AppIcon name="status" size={15} />Current recovery protocol</p><h2>Start with these actions</h2></div><span>{plan.generatedAt ? format(parseISO(plan.generatedAt), 'MMM d · h:mm a') : 'Current plan'}</span></header>
      <div className="recovery-plan-tab-panel" id="recovery-priorities-panel"><div className="recovery-priority-visual"><span><AppIcon name="recovery" size={25} /></span><div><strong>Highest value first</strong><small>Actions are ordered from the latest session and what comes next.</small></div></div>{priorities.length > 0 ? <div className="recovery-action-windows">{actionWindows.map((window) => <article className={`recovery-action-window ${window.tone}`} key={window.label}><span>{window.label}</span>{window.items.length ? <ul>{window.items.map((priority) => <li key={priority}>{priority}</li>)}</ul> : <p>No additional action is called out in this window.</p>}</article>)}</div> : <p className="recovery-empty-copy">Recheck how you feel before your next session.</p>}</div>
      {detailSections.length > 0 && <div className="recovery-plan-tab-panel recovery-accordion" id="recovery-details-panel">{detailSections.map((section, index) => <RecoveryDetailCard initiallyOpen={index === 0} key={section.id} section={section} />)}</div>}
      <div className="recovery-plan-tab-panel recovery-context-panel" id="recovery-context-panel"><CheckoutContext checkout={checkout} event={event} embedded /><details className="recovery-context-disclosure"><summary>What shaped this plan <AppIcon name="chevron" size={17} /></summary><p>{plan.contextFactors?.length ? plan.contextFactors.join(' · ') : 'Your completed session, current fatigue and soreness, pain response, and next scheduled event.'}</p></details></div>
      <footer className="recovery-plan-actions"><span><AppIcon name="shield" size={16} />Saved for this checkout</span><button className="recovery-plan-mobility-button" onClick={onViewMobility} type="button">View Mobility<AppIcon name="arrow" size={17} /></button></footer></section>}
  </div>
}

function RecoveryDetailCard({ initiallyOpen, section }) {
  const items = Array.isArray(section.items) ? section.items.filter(Boolean) : []
  const heading = <><span className="recovery-detail-icon"><AppIcon name={getRecoverySectionIcon(section)} size={19} /></span><span><strong>{section.title}</strong><small>{section.summary}</small></span></>

  if (!items.length) return <article className="recovery-detail-static">{heading}</article>

  return <details open={initiallyOpen || undefined}><summary>{heading}<AppIcon name="chevron" size={18} /></summary><ul>{items.map((item) => <li key={item}>{item}</li>)}</ul></details>
}

function CheckoutContext({ checkout, embedded = false, event }) {
  if (!checkout) return <p className="recovery-empty-copy">No checkout context is available yet.</p>
  return <section className={`recovery-latest recovery-checkout-context glass-panel${embedded ? ' embedded' : ''}`}><div className="recovery-section-heading"><div><p className="eyebrow">Latest checkout</p><h2>{event?.title ?? checkout.eventTitle ?? checkout.title ?? 'Training session'}</h2></div><span>{formatCheckoutDate(checkout.date)}</span></div><div className="recovery-session-facts"><span><strong>{checkout.actualMinutes ?? 0}</strong><small>min</small></span><span><strong>{checkout.difficulty ?? 0}/10</strong><small>effort</small></span><span><strong>{checkout.postSoreness ?? 0}/5</strong><small>soreness</small></span></div></section>
}

function getRecoverySectionIcon(section) {
  const value = `${section?.id ?? ''} ${section?.title ?? ''}`.toLowerCase()
  if (/hydrat|fluid|water/.test(value)) return 'water'
  if (/fuel|nutrition|meal|protein|carb/.test(value)) return 'fuel'
  if (/sleep|rest/.test(value)) return 'sleep'
  if (/pain|symptom|warning|reassess/.test(value)) return 'alert'
  if (/next|timeline|hour|later/.test(value)) return 'sessions'
  return 'recovery'
}
