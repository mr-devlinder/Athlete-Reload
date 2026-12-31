import NumberFlow from '@number-flow/react'
import { format } from 'date-fns'
import { useEffect, useState } from 'react'
import { readinessLine } from '../../app/helpers/chain'
import { READINESS_VERSION } from '../../domain/readiness/weights'
import { getRecoveryPriorities } from '../../domain/recovery/recoveryPlanPresentation'
import { getCheckoutForEvent, hasEventStarted } from '../../utils/events'
import { AppIcon } from '../ui/AppIcon'
import { ActionRunway } from '../ui/layout/ActionRunway'
import { DestinationCanvas, DestinationSection } from '../ui/layout/DestinationCanvas'
import { FoodAndWater } from './FoodAndWater'
import { TimedPlan } from './TimedPlan'
import {
  formatTimeLabel,
  getCheckInReminder,
  getCurrentStateSignals,
  getEntriesBetween,
  getEntriesSince,
  getEventName,
  getNextEvent,
  getPrimaryHomeAction,
  getRecommendationNextMoves,
  getRecoverySummary,
  getRelevantCheckIn,
  getTodayPlan,
} from './todayModel'

const momentIcons = { fueling: 'nutrition', hydration: 'water', recovery: 'recovery' }
const momentTones = { complete: 'positive', warning: 'warning' }

export function TodayView({
  athleteProfile,
  checkouts,
  dailyWellness,
  eventChain = new Map(),
  history,
  nutritionHistory,
  recoveryCompletions = [],
  schedule,
  showTargets,
  onGoCheckIn,
  onOpenCheckout,
  onOpenSchedule,
  onSaveWellness,
  onViewRecovery,
}) {
  const [now, setNow] = useState(() => new Date())
  const unitSystem = athleteProfile?.unitSystem ?? 'imperial'

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const today = format(now, 'yyyy-MM-dd')
  const dueCheckout = schedule.find((event) => event.date === today && hasEventStarted(event, now)
    && history.some((entry) => entry.eventId === event.id && entry.checkInType !== 'post_event')
    && !getCheckoutForEvent(checkouts, event.id))
  const checkInReminder = getCheckInReminder(schedule, history, now)
  const nextEvent = getNextEvent(schedule.filter((event) => !getCheckoutForEvent(checkouts, event.id)), now)
  const primaryEvent = dueCheckout ?? checkInReminder ?? nextEvent
  const todayCheckIn = getRelevantCheckIn(history, primaryEvent, now)
  // An event that hasn't started is scored live, so a checkout changes it at once.
  const live = primaryEvent && !dueCheckout ? eventChain.get(primaryEvent.id) : null
  const plan = live?.plan ?? todayCheckIn?.recommendation ?? null
  const latestRecoveryPlan = recoveryCompletions[0]?.details?.plan
  const primaryAction = getPrimaryHomeAction({
    checkInReminder,
    dailyRecommendation: plan,
    dueCheckout,
    latestRecoveryPlan,
    nextEvent,
    onGoCheckIn,
    onOpenCheckout,
    onViewRecovery,
    recoveryPriorities: getRecoveryPriorities(latestRecoveryPlan, 3),
    todayCheckIn,
  })
  const recovery = getRecoverySummary(getEntriesSince(history, 6), getEntriesBetween(history, 13, 7))
  const score = plan?.score == null ? null : Math.round(Number(plan.score))
  const safety = plan?.override || plan?.headNote || plan?.redFlag
  const planCard = plan && <PlanCard moves={getRecommendationNextMoves(plan, primaryAction.detail)} plan={plan} signals={getCurrentStateSignals({ dailyRecommendation: plan, dailyWellness, recovery, todayCheckIn, unitSystem })} />
  const moments = getTodayPlan(schedule, history, checkouts, dailyWellness, recoveryCompletions, now, unitSystem).map((moment) => ({
    action: moment.action === 'pre'
      ? { label: 'Check in', onClick: () => onGoCheckIn(moment) }
      : moment.action === 'post' ? { label: 'Check out', onClick: () => onOpenCheckout(moment) } : undefined,
    complete: moment.statusTone === 'complete',
    detail: [moment.status, readinessLine(eventChain.get(moment.id)), eventChain.get(moment.id)?.turnaround].filter(Boolean).join(' · '),
    icon: momentIcons[moment.kind] ?? 'sessions',
    id: moment.id,
    time: moment.timeLabel ?? (formatTimeLabel(moment.time) || 'All day'),
    title: moment.title ?? getEventName(moment),
    tone: momentTones[moment.statusTone] ?? 'neutral',
  }))

  return (
    <DestinationCanvas id="today" title="Today">
      <DestinationSection className="today-hero card" destinationId="today" id="next" label="Next up">
        <div className="today-hero-copy">
          <time>{primaryEvent ? describeEvent(primaryEvent, now) : format(now, 'EEEE, MMMM d')}</time>
          <h2>{primaryEvent ? getEventName(primaryEvent) : 'Nothing planned yet'}</h2>
          {!primaryEvent && <p>Add a practice, game or workout to get started.</p>}
          {!plan?.override && live?.change && <p role="status">{live.change}</p>}
          {!plan?.override && live?.turnaround && <p>{live.turnaround}</p>}
          {plan?.readinessVersion === READINESS_VERSION && <Readiness label={plan.readinessState ?? plan.label} plan={plan} score={score} soFar={Boolean(live?.plan) && !live.checkedIn} />}
          {primaryAction.onClick
            ? <button className="primary-button" onClick={primaryAction.onClick} type="button">{primaryAction.label}<AppIcon name="arrow" size={18} /></button>
            : <button className="primary-button" onClick={onOpenSchedule} type="button">{primaryEvent ? 'View schedule' : 'Add an event'}<AppIcon name="arrow" size={18} /></button>}
        </div>
        {plan?.readinessVersion !== READINESS_VERSION && <Readiness label={plan?.readinessState ?? plan?.label} plan={plan} score={score} />}
      </DestinationSection>

      {safety && planCard}
      {!plan?.override && <TimedPlan now={now} schedule={schedule} checkouts={checkouts} athleteProfile={athleteProfile} plan={plan} wellness={dailyWellness} onSave={onSaveWellness} />}
      {!safety && planCard}

      <DestinationSection destinationId="today" id="day" label="Your day">
        <h2 className="section-title">Events and logs</h2>
        {moments.length ? <ActionRunway items={moments} label="Today’s events and logs" /> : <p className="empty-note">Nothing on the schedule today.</p>}
      </DestinationSection>

      <DestinationSection destinationId="today" id="food" label="Food and water">
        <FoodAndWater athleteProfile={athleteProfile} nutritionHistory={nutritionHistory} onSaveWellness={onSaveWellness} schedule={schedule} showTargets={showTargets} />
      </DestinationSection>
    </DestinationCanvas>
  )
}

function Readiness({ label, plan, score, soFar }) {
  // Words come first; the number sits under them.
  if (plan?.readinessVersion === READINESS_VERSION) {
    return (
      <div className={`today-verdict ${plan.tone}`}>
        <strong>{label}</strong>
        {!plan.override && <span>{score} of 100 · {soFar ? 'So far' : plan.certainty}</span>}
        {!plan.override && !soFar && plan.certainty === 'Less certain' && <span>{plan.ask}</span>}
      </div>
    )
  }
  return (
    <div className={`today-readiness${score == null ? ' empty' : ''}`} style={{ '--readiness': `${(score ?? 0) * 3.6}deg` }}>
      <div>{score == null ? <AppIcon name="readiness" size={26} /> : <NumberFlow value={score} />}</div>
      <strong>{score == null ? 'Check in to see readiness' : label}</strong>
    </div>
  )
}

function PlanCard({ moves, plan, signals }) {
  const reasons = (plan.reasons ?? []).map((reason) => typeof reason === 'string' ? reason : reason.label).filter(Boolean).slice(0, 3)
  return (
    <DestinationSection className="today-plan card" destinationId="today" id="plan" label="Your plan">
      <h2 className="section-title">Your plan</h2>
      {plan.headNote && <p className="today-head-note" role="alert">{plan.headNote}</p>}
      {plan.readinessVersion === READINESS_VERSION && !plan.override && reasons.length > 0 && <p className="today-reasons">{reasons.map(sentenceCase).join(' · ')}</p>}
      <p>{plan.primaryAction?.instruction ?? plan.action ?? plan.summary}</p>
      {plan.helps?.length > 0 && <ul className="today-helps">{plan.helps.map((help) => <li key={help}>{help}</li>)}</ul>}
      {!plan.override && moves.length > 0 && <ol>{moves.map((move) => <li key={move}>{move}</li>)}</ol>}
      {(reasons.length > 0 || signals.length > 0) && (
        <details>
          <summary>Why<AppIcon name="chevron" size={17} /></summary>
          {reasons.length > 0 && <ul>{reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}
          <dl>{signals.map((signal) => <div key={signal.label}><dt>{signal.label}</dt><dd>{signal.value}</dd></div>)}</dl>
        </details>
      )}
    </DestinationSection>
  )
}

const sentenceCase = (value) => value.charAt(0).toUpperCase() + value.slice(1)

function describeEvent(event, now) {
  const day = event.date === format(now, 'yyyy-MM-dd') ? 'Today' : format(new Date(`${event.date}T12:00:00`), 'EEEE, MMM d')
  const time = event.time ? formatTimeLabel(event.time) : 'All day'
  const team = event.association && event.association !== 'Personal' ? event.association : ''
  return [`${day}, ${time}`, team].filter(Boolean).join(' · ')
}
