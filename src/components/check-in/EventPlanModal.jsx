import { AppIcon } from '../ui/AppIcon'
import { Dialog } from '../ui/overlays/OverlayPrimitives'

const prioritySections = ['pain-guidance', 'warm-up-focus', 'fatigue-load', 'performance-focus', 'event-preparation', 'hydration-target', 'fueling-target', 'pre-event-timeline']

export function EventPlanModal({ checkIn, context, onClose, recommendation }) {
  return <Dialog className="ai-decision-overlay" label="Your event plan" onClose={onClose} open showClose={false}>
    <section className="ai-decision-modal">
      <DecisionHeader context={context} onClose={onClose} />
      <EventPlanReport checkIn={checkIn} recommendation={recommendation} />
      <footer className="ai-decision-footer"><button className="primary-button" onClick={onClose} type="button">Continue to Today</button></footer>
    </section>
  </Dialog>
}

export function EventPlanReport({ checkIn, recommendation }) {
  const sections = Object.fromEntries((recommendation.reportSections ?? []).filter((section) => section?.id).map((section) => [section.id, section]))
  const details = prioritySections.map((id) => sections[id]).filter((section) => section?.summary || section?.items?.length).slice(0, 5)
  const reasons = normalizeItems(recommendation.reasons, 'label').map(formatSentence).slice(0, 3)
  const warnings = normalizeItems(recommendation.warnings, 'message').map(formatSentence).slice(0, 2)
  const primaryAction = formatSentence(recommendation.primaryAction?.instruction ?? recommendation.action)
  const score = Math.max(0, Math.min(100, Number(recommendation.score) || 0))
  const snapshot = getCheckInSnapshot(checkIn)
  const coachingActions = (recommendation.coachingActions ?? []).filter((action) => ['before_event', 'during_event'].includes(action?.horizon)).slice(0, 4)
  const dataQuality = recommendation.dataQuality ?? {}

  return <div className="ai-decision-report">
      <div className="ai-decision-hero">
        {!recommendation.override && <div className="ai-decision-score" style={{ '--decision-score': `${score * 3.6}deg` }}><strong>{score}</strong><small>/100 readiness</small></div>}
        <div><h2 id="ai-decision-title">{formatTitle(recommendation.label)}</h2><p>{formatSentence(recommendation.summary)}</p>{recommendation.headNote && <p role="alert"><strong>{recommendation.headNote}</strong></p>}</div>
      </div>

      <section className="ai-decision-action"><span><AppIcon name="performance" size={17} />Do this now</span><strong>{primaryAction}</strong></section>

      {coachingActions.length > 0 && <section className="ai-decision-sequence"><div className="ai-decision-section-title"><strong>Your event sequence</strong><span>Before and during this event only</span></div><ol>{coachingActions.map((action, index) => <li key={action.actionId}><span>{String(index + 1).padStart(2, '0')}</span><div><small>{formatHorizon(action.horizon)} · {formatSentence(action.timing)}</small><strong>{formatTitle(action.title)}</strong>{action.whyNow && <p>{formatSentence(action.whyNow)}</p>}{action.steps?.length > 0 && <ul>{action.steps.slice(0, 3).map((step) => <li key={step}>{formatSentence(step)}</li>)}</ul>}<em>{formatSentence(action.stopOrModifyWhen)}</em></div></li>)}</ol></section>}

      {reasons.length > 0 && <section className="ai-decision-drivers"><div><strong>Why this plan</strong></div><ul>{reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul></section>}

      {details.length > 0 && <section className="ai-decision-details"><div className="ai-decision-section-title"><strong>Event plan</strong></div><div>{details.map((section) => <article className={section.id === 'pain-guidance' ? 'risk' : ''} key={section.id}><span><AppIcon name={getIcon(section.id)} size={17} /></span><div><strong>{formatTitle(section.title)}</strong>{section.summary && <p>{formatSentence(section.summary)}</p>}{section.items?.length > 0 && <ul>{section.items.slice(0, 3).map((item) => <li key={item}>{formatSentence(item)}</li>)}</ul>}</div></article>)}</div></section>}

      {snapshot.length > 0 && <section className="ai-decision-snapshot"><div className="ai-decision-section-title"><strong>Saved check-in</strong></div><div>{snapshot.map(([label, value]) => <span key={label}><small>{label}</small><strong>{value}</strong></span>)}</div></section>}

      {warnings.length > 0 && <section className="ai-decision-watch"><span><AppIcon name="alert" size={17} />Watch during the event</span><ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul></section>}

      <details className="ai-decision-evidence"><summary>Data, evidence, and limits</summary><div><p><strong>Decision boundary.</strong> Readiness and guidance come from fixed rules and your answers. This is not medical advice.</p>{dataQuality.baselineStatus && <p><strong>Baseline.</strong> {formatBaseline(dataQuality)}</p>}{dataQuality.freshness && <p><strong>Freshness.</strong> {formatFreshness(dataQuality.freshness)}</p>}{dataQuality.limitations?.length > 0 && <ul>{dataQuality.limitations.slice(0, 5).map((item) => <li key={item}>{formatSentence(item)}</li>)}</ul>}{recommendation.evidenceSourceIds?.length > 0 && <p><strong>Evidence controls.</strong> {recommendation.evidenceSourceIds.map(formatEvidenceId).join(' · ')}</p>}</div></details>
  </div>
}

export function DecisionHeader({ context, onClose }) {
  return <header className="ai-decision-header">
    <div><span><AppIcon name="performance" size={15} />Your event plan</span><small>{formatTitle(context.session)}</small></div>
    <button aria-label="Close event plan" className="ghost-close" onClick={onClose} type="button">Close</button>
  </header>
}

export function CheckoutSavedModal({ context, onClose, onOpenRecovery }) {
  const eventName = formatTitle(context.session || 'Completed event')
  return <Dialog className="checkout-ai-overlay" label="Checkout saved" onClose={onClose} open showClose={false}>
    <section className="checkout-ai-modal">
      <button aria-label="Close checkout result" className="checkout-ai-close" onClick={onClose} type="button">Close</button>
      <div className="checkout-ai-mark"><AppIcon name="recovery" size={24} /></div>
      <span>Checkout saved</span>
      <h2 id="checkout-ai-title">Your recovery plan is ready.</h2>
      <p>{eventName} has been saved to History. Open Recovery to see your complete plan and next actions.</p>
      <button className="primary-button checkout-ai-recovery-button" onClick={onOpenRecovery} type="button"><AppIcon name="recovery" size={18} />Go to Recovery</button>
    </section>
  </Dialog>
}

function normalizeItems(items = [], key) {
  return items.map((item) => typeof item === 'string' ? item : item?.[key]).filter(Boolean)
}

function formatSentence(value) {
  const text = cleanText(value)
  if (!text) return ''
  const normalized = isAllCaps(text) ? text.toLowerCase() : text
  const sentence = normalized.charAt(0).toUpperCase() + normalized.slice(1)
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`
}

function formatTitle(value) {
  const text = cleanText(value)
  if (!text) return ''
  const normalized = isAllCaps(text) ? text.toLowerCase() : text
  return normalized.split(/\s+/).map((word) => /^[A-Z0-9/]+$/.test(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
}

function cleanText(value) {
  return String(value ?? '').trim().replaceAll('**', '').replace(/^[-•]\s*/, '')
}

function isAllCaps(value) {
  return /[A-Z]/.test(value) && value === value.toUpperCase()
}

function getCheckInSnapshot(checkIn) {
  if (!checkIn) return []
  const painScores = Object.values(checkIn.painMap ?? {}).map(Number).filter(Number.isFinite)
  const pain = Math.max(Number(checkIn.pain) || 0, ...painScores, 0)
  return [
    ['Energy', scaleValue(checkIn.energy, 5)],
    ['Fatigue', scaleValue(checkIn.fatigue, 5)],
    ['Soreness', scaleValue(checkIn.soreness, 5)],
    ['Sleep', checkIn.sleep == null ? null : `${Number(checkIn.sleep)} hr`],
    ['Sleep quality', scaleValue(checkIn.sleepQuality, 5)],
    ['Stress', scaleValue(checkIn.stress, 5)],
    ['Pain', pain > 0 ? `${pain}/10` : 'None reported'],
    ['Expected effort', scaleValue(checkIn.expectedDifficulty, 10)],
  ].filter(([, value]) => value !== null)
}

function scaleValue(value, max) {
  return value === null || value === undefined || value === '' ? null : `${Number(value)}/${max}`
}

function getIcon(id) {
  return ({
    'pain-guidance': 'alert',
    'warm-up-focus': 'warmup',
    'fatigue-load': 'recovery',
    'hydration-target': 'water',
    'fueling-target': 'fuel',
    'performance-focus': 'performance',
    'event-preparation': 'spark',
  })[id] ?? 'spark'
}

function formatHorizon(value) {
  return ({ before_event: 'Before event', during_event: 'During event' })[value] ?? formatTitle(String(value ?? '').replaceAll('_', ' '))
}

function formatBaseline(dataQuality) {
  if (dataQuality.baselineStatus === 'established') return `${dataQuality.baselineSamples} comparable inputs support a personal baseline.`
  if (dataQuality.baselineStatus === 'learning') return `Learning from ${dataQuality.baselineSamples} comparable input${dataQuality.baselineSamples === 1 ? '' : 's'}; trend conclusions remain limited.`
  return 'No comparable personal baseline is available yet; current inputs are shown without pretending they are a trend.'
}

function formatFreshness(freshness) {
  const entries = Object.entries(freshness).filter(([, value]) => value).map(([key, value]) => `${formatTitle(key.replaceAll(/([A-Z])/g, ' $1'))}: ${value}`)
  return entries.length ? `${entries.join(' · ')}.` : 'Source timing was not available.'
}

function formatEvidenceId(value) {
  return formatTitle(String(value).replace(/-20\d{2}$/, '').replaceAll('-', ' '))
}
