import { BodyPainMap } from './BodyPainMap'
import { Slider } from './FormControls'
import { SectionHeading } from './SectionHeading'
import { VoiceDraftButton } from './VoiceDraftButton'
import { RecommendationCard } from './RecommendationCard'
import { getCheckoutForEvent, hasEventStarted, isAllDayEvent } from '../utils/events'
import { getCheckInFlowState } from '../domain/wellness/progressiveFlow'
import { formatHydration } from '../utils/units'

export function CheckInView({
  checkIn,
  checkouts = [],
  dailyWellness,
  eventPreparationContext,
  isSavedToday,
  isSaving,
  selectedEvent,
  savedEntry,
  todayEvents = [],
  todayLabel,
  onSave,
  onQuickSave,
  onEditToday,
  onOpenCheckout,
  onUpdate,
  isFirstEventToday,
  isQuickMode = false,
  restDayPlanned = false,
  unitSystem = 'imperial',
}) {
  const selectedEventLabel = selectedEvent?.title ?? 'Open training day'
  const selectedCheckout = getCheckoutForEvent(checkouts, selectedEvent?.id)
  const canPostCheckIn = selectedEvent && hasEventStarted(selectedEvent) && !selectedCheckout
  const hasAllDayWellnessEvent = todayEvents.some(isAllDayEvent)
  const hasScheduledEventToday = todayEvents.length > 0
  const painConcern = checkIn.painConcern ?? (Object.values(checkIn.painMap ?? {}).some((value) => Number(value) > 0) ? true : null)
  const symptomConcern = checkIn.symptomConcern ?? (Number(checkIn.illnessSymptoms) > 0 ? true : null)
  const asksLegHeaviness = shouldAskLegHeaviness(selectedEvent, checkIn)
  const effectiveCheckIn = {
    ...checkIn,
    energy: checkIn.energy ?? 3,
    fatigue: checkIn.fatigue ?? 0,
    soreness: checkIn.soreness ?? 0,
    stress: checkIn.stress ?? 0,
    ...(isFirstEventToday ? { sleep: checkIn.sleep ?? 8, sleepQuality: checkIn.sleepQuality ?? 3 } : {}),
    ...(asksLegHeaviness ? { legHeaviness: checkIn.legHeaviness ?? 0 } : {}),
    painConcern,
    symptomConcern,
  }
  const flowState = getCheckInFlowState(effectiveCheckIn, { requireSleep: isFirstEventToday, requireLegHeaviness: asksLegHeaviness })
  const flowProgress = getCheckInProgress(flowState, painConcern, symptomConcern)

  if (isSaving) {
    return (
      <div className="checkin-saving-state" data-tour="check-in-page" role="status" aria-live="polite">
        <span className="checkin-saving-spinner" aria-hidden="true" />
        <p>Check-in complete</p>
        <h1>Building your event plan.</h1>
        <span>Your answers are saved. Athlete Reload is evaluating them with your event context.</span>
      </div>
    )
  }

  if (!selectedEvent) {
    return (
      <div className="saved-checkin" data-tour="check-in-page">
        <SectionHeading eyebrow={todayLabel} title={hasScheduledEventToday ? 'No event check-in available.' : 'No events scheduled today.'} />
        {hasScheduledEventToday && <p>{restDayPlanned || hasAllDayWellnessEvent
          ? 'Rest Day and Recovery Day wellness check-ins open at 12:00 PM. No checkout is required.'
          : 'Check-ins are available starting 3 hours before a physical event scheduled for today.'}</p>}
      </div>
    )
  }

  if (isSavedToday) {
    const savedRecommendation = savedEntry?.recommendation
    return (
      <div className="saved-checkin checkin-result-page" data-tour="check-in-page">
        <header className="saved-checkin-header"><div><span>Ready for</span><h1>{selectedEventLabel}</h1><p>{selectedEvent?.time ? `${formatEventTime(selectedEvent.time)} · ${getTimeUntilEvent(selectedEvent)}` : 'All-day event'}</p></div><div className="saved-checkin-actions">{canPostCheckIn && <button className="primary-button compact-action" onClick={() => onOpenCheckout(selectedEvent)} type="button">Complete Checkout</button>}<button className="ghost-close" onClick={onEditToday} type="button">Edit check-in</button></div></header>
        {savedRecommendation ? <RecommendationCard recommendation={savedRecommendation} recommendationStatus={savedRecommendation._source ? 'ai' : 'local'} session={selectedEventLabel} /> : <section className="checkin-result-fallback"><SectionHeading eyebrow="Check-in saved" title="Your current state is recorded." /><p>{selectedCheckout ? 'Checkout is also complete for this event.' : 'Your answers will be used by preparation, Recovery, and History.'}</p></section>}
      </div>
    )
  }

  return (
    <div className="checkin-experience" data-tour="check-in-page">
      <header className="checkin-context-header" data-tour="check-in-intro">
        <div><span>Pre-event check-in</span><h1>How are you feeling before your session?</h1><p>{selectedEventLabel} · {selectedEvent?.time ? `${formatEventTime(selectedEvent.time)} · ${getTimeUntilEvent(selectedEvent)}` : 'Today'} · {selectedEvent?.type ?? 'Training'}</p></div>
        <FlowProgress current={flowProgress.current} label={flowProgress.label} total={3} />
      </header>

      <div className="checkin-layout">
        <main className="checkin-questionnaire">
          <section className="question-block" aria-labelledby="wellness-heading">
            <div className="question-block-heading"><span>NOW</span><div><h2 id="wellness-heading">Your pre-event snapshot</h2><p>The displayed values are ready to save. Adjust only what feels different today.</p></div></div>
            <div className="wellness-slider-grid">
              <Slider label="Energy" min={0} max={5} lowLabel="0 · Empty" highLabel="5 · Powerful" unit=" / 5" value={effectiveCheckIn.energy} onChange={(value) => onUpdate('energy', value)} />
              <Slider label="Fatigue" min={0} max={5} lowLabel="0 · Fresh" highLabel="5 · Exhausted" unit=" / 5" value={effectiveCheckIn.fatigue} onChange={(value) => onUpdate('fatigue', value)} />
              <Slider label="Soreness" min={0} max={5} lowLabel="0 · None" highLabel="5 · Severe" unit=" / 5" value={effectiveCheckIn.soreness} onChange={(value) => onUpdate('soreness', value)} />
              <Slider label="Stress" min={0} max={5} lowLabel="0 · Calm" highLabel="5 · Overloaded" unit=" / 5" value={effectiveCheckIn.stress} onChange={(value) => onUpdate('stress', value)} />
              {isFirstEventToday && <Slider label="Sleep quality" min={0} max={5} lowLabel="0 · Poor" highLabel="5 · Excellent" unit=" / 5" value={effectiveCheckIn.sleepQuality} onChange={(value) => onUpdate('sleepQuality', value)} />}
              {isFirstEventToday && <Slider label="Sleep duration" min={0} max={10} step={0.5} lowLabel="0 hours" highLabel="10+ hours" formatValue={(value) => `${value} hr`} value={effectiveCheckIn.sleep} onChange={(value) => onUpdate('sleep', value)} />}
              {asksLegHeaviness && <Slider description="Shown because this event or your current response is lower-body demanding." label="Leg heaviness" min={0} max={5} lowLabel="0 · Normal" highLabel="5 · Very heavy" unit=" / 5" value={effectiveCheckIn.legHeaviness} onChange={(value) => onUpdate('legHeaviness', value)} />}
            </div>
          </section>

          <section className="question-block safety-question">
            <div className="question-block-heading"><span>CHECK</span><div><h2>Any pain or injury concern today?</h2><p>Answer no and you are done with this topic.</p></div></div>
            <BinaryChoice value={painConcern} onChange={(value) => { onUpdate('painConcern', value); if (!value) { onUpdate('painMap', Object.fromEntries(Object.keys(checkIn.painMap ?? {}).map((key) => [key, 0]))); onUpdate('pain', 0); onUpdate('painDetails', {}); onUpdate('location', null); onUpdate('injuryType', null); onUpdate('painType', null); onUpdate('painTrend', null); onUpdate('affectedMovement', null); onUpdate('hurtsWhen', null) } }} />
          </section>
          {painConcern && <div className="progressive-branch pain-branch"><BodyPainMap
          affectedMovement={checkIn.affectedMovement}
          hurtsWhen={checkIn.hurtsWhen}
          injuryType={checkIn.injuryType}
          painType={checkIn.painType}
          painTrend={checkIn.painTrend}
          details={checkIn.painDetails}
          value={checkIn.painMap}
          onDetailsChange={(value) => onUpdate('painDetails', value)}
          onChange={(value) => onUpdate('painMap', value)}
        /></div>}

          <section className="question-block safety-question">
            <div className="question-block-heading"><span>CHECK</span><div><h2>Feeling sick or noticing anything unusual?</h2><p>Only report a change from what is normal for you.</p></div></div>
            <BinaryChoice value={symptomConcern} onChange={(value) => { onUpdate('symptomConcern', value); onUpdate('illnessSymptoms', value ? 1 : 0) }} />
            {symptomConcern && <div className="symptom-impact"><Slider description="How much is this affecting you right now?" label="Symptom impact" min={0} max={5} lowLabel="0 · Barely" highLabel="5 · Strongly" value={checkIn.illnessSymptoms ?? 1} formatValue={formatIllnessValue} onChange={(value) => onUpdate('illnessSymptoms', value)} /></div>}
          </section>
        </main>

        <aside className="checkin-context-rail">
          <div className="checkin-event-context"><span>Event context</span><strong>{selectedEventLabel}</strong><small>{selectedEvent?.time ? `${formatEventTime(selectedEvent.time)} · ${getTimeUntilEvent(selectedEvent)}` : 'All day'}</small><small>{selectedEvent?.load ?? 'Open'} demand · {selectedEvent?.association ?? 'Personal'}</small></div>
          <DailyFuelContext dailyWellness={dailyWellness} eventPreparationContext={eventPreparationContext} unitSystem={unitSystem} />
          <div className="checkin-voice"><span>Prefer to speak?</span><p>Describe how you feel, then review what was captured.</p><VoiceDraftButton onQuickSave={onQuickSave} onApply={(draft) => Object.entries(draft).forEach(([field, value]) => { if (value !== null && field !== 'notes') onUpdate(field, value) })} /></div>
          {isQuickMode && <p className="checkin-mode-note">Quick mode keeps only the signals that can change today’s recommendation.</p>}
        </aside>
      </div>

      <footer className="questionnaire-submit-bar"><div><strong>{flowState.complete ? 'Ready to save' : `${flowState.missing.length} answer${flowState.missing.length === 1 ? '' : 's'} remaining`}</strong><span>{flowState.complete ? 'Your recommendation will use this event and today’s context.' : flowState.nextPrompt ?? 'Complete the required questions above.'}</span></div><div className="questionnaire-submit-actions"><button className="secondary-button" onClick={() => { onUpdate('painConcern', true); requestAnimationFrame(() => document.querySelector('.pain-branch')?.scrollIntoView({ behavior: 'smooth', block: 'center' })) }} type="button">Flag a concern</button><button className="primary-button" disabled={isSaving || !flowState.complete} onClick={() => onSave({ ...effectiveCheckIn, inputMethod: 'form-defaults' })} type="button">{isSaving ? 'Saving…' : 'Proceed with plan'}</button></div></footer>
    </div>
  )
}

function BinaryChoice({ onChange, value }) {
  return <div className="binary-choice"><button aria-pressed={value === false} onClick={() => onChange(false)} type="button"><strong>No</strong><span>Nothing to report</span></button><button aria-pressed={value === true} onClick={() => onChange(true)} type="button"><strong>Yes</strong><span>Add details</span></button></div>
}

function FlowProgress({ current, label, total }) {
  const progress = Math.round((current / total) * 100)
  return <div className="checkin-progress-status" role="status"><div><b>{label}</b><small>{current} of {total} sections complete</small></div><span aria-hidden="true"><i style={{ width: `${progress}%` }} /></span></div>
}

function getCheckInProgress(flowState, painConcern, symptomConcern) {
  const snapshotMissing = flowState.missing.some((field) => ['energy', 'fatigue', 'soreness', 'stress', 'sleep', 'sleepQuality', 'legHeaviness'].includes(field))
  const painMissing = flowState.missing.some((field) => field === 'painConcern' || field === 'painLocation' || field.startsWith('painDetails.'))
  const symptomMissing = flowState.missing.some((field) => field === 'symptomConcern' || field === 'symptomImpact')
  const current = [!snapshotMissing, typeof painConcern === 'boolean' && !painMissing, typeof symptomConcern === 'boolean' && !symptomMissing].filter(Boolean).length
  const label = current === 3 ? 'Ready to review' : current === 0 ? 'Start with your signals' : current === 1 ? 'Safety check next' : 'One final check'
  return { current, label }
}

function formatIllnessValue(value) {
  if (value === 0) return '0 - None'
  if (value <= 2) return `${value} - Mild`
  return `${value} - Unwell`
}

function shouldAskLegHeaviness(event, checkIn) {
  const eventText = `${event?.title ?? ''} ${event?.type ?? ''}`.toLowerCase()
  return /run|sprint|track|soccer|football|basketball|hockey|rugby|lacrosse|cycling|bike|leg|lower body|squat|deadlift|game|match|race/.test(eventText)
    || Number(checkIn.fatigue) >= 3
    || Number(checkIn.soreness) >= 3
}

function formatEventTime(value) {
  if (!value) return ''

  const inputMatch = String(value).match(/^(\d{1,2}):(\d{2})$/)

  if (!inputMatch) return value

  const hour = Number(inputMatch[1])
  const minute = inputMatch[2]
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour % 12 || 12

  return `${displayHour}:${minute} ${suffix}`
}

function getTimeUntilEvent(event) {
  if (!event?.date || !event?.time) return 'Time not set'
  const milliseconds = new Date(`${event.date}T${event.time}`).getTime() - Date.now()
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) return 'Event has started'
  const totalMinutes = Math.max(1, Math.round(milliseconds / 60_000))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${hours ? `${hours}h ` : ''}${minutes}m until event`
}

function DailyFuelContext({ dailyWellness, eventPreparationContext, unitSystem }) {
  const hydrationMl = Number(dailyWellness?.hydrationMl ?? 0)
  const meals = dailyWellness?.nutritionEntries ?? []
  const fuel = eventPreparationContext?.fuel
  const hydration = eventPreparationContext?.hydration
  const statusLabel = (status) => ({
    'on-track': 'On track',
    'slightly-behind': 'Slightly behind',
    behind: 'Behind',
    'insufficient-data': 'Insufficient data',
    'not-applicable': 'Not applicable',
  })[status] ?? 'Insufficient data'

  return (
    <div className="daily-fuel-context">
      <span>Event fuel context</span>
      <strong>Fuel: {statusLabel(fuel?.status)} · Hydration: {statusLabel(hydration?.status)}</strong>
      <small>{fuel?.message ?? `${meals.length} food items and ${formatHydration(hydrationMl, unitSystem)} logged before check-in.`}</small>
      {hydration?.message && <small>{hydration.message}</small>}
      <small className="daily-fuel-context-note">Update hydration and meals in Nutrition.</small>
    </div>
  )
}
