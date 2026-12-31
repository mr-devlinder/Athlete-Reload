import { BodyPainMap } from '../body/BodyPainMap'
import { Slider } from '../ui/FormControls'
import { SectionHeading } from '../ui/SectionHeading'
import { PlanSummary } from './PlanSummary'
import { getEventDetails } from '../../domain/events/eventDetails'
import { eventTitle, theEvent } from '../../domain/voice/words'
import { getCheckoutForEvent, hasEventStarted, isAllDayEvent } from '../../utils/events'
import { getCheckInFlowState } from '../../domain/wellness/progressiveFlow'
import { getNutritionTotals } from '../../lib/nutrition'
import { formatHydration } from '../../utils/units'

export function CheckInView({
  checkIn,
  checkouts = [],
  dailyWellness,
  isSavedToday,
  isSaving,
  selectedEvent,
  savedEntry,
  todayEvents = [],
  todayLabel,
  onSave,
  onEditToday,
  onOpenCheckout,
  onUpdate,
  isFirstEventToday,
  restDayPlanned = false,
  unitSystem = 'imperial',
}) {
  const selectedEventLabel = selectedEvent ? eventTitle(selectedEvent) : 'Today'
  const selectedCheckout = getCheckoutForEvent(checkouts, selectedEvent?.id)
  const canPostCheckIn = selectedEvent && hasEventStarted(selectedEvent) && !selectedCheckout
  const hasAllDayWellnessEvent = todayEvents.some(isAllDayEvent)
  const hasScheduledEventToday = todayEvents.length > 0
  const painConcern = checkIn.painConcern ?? (Object.values(checkIn.painMap ?? {}).some((value) => Number(value) > 0) ? true : null)
  const symptomConcern = checkIn.symptomConcern ?? (Number(checkIn.illnessSymptoms) > 0 ? true : null)
  const asksLegHeaviness = shouldAskLegHeaviness(selectedEvent, checkIn)
  const answers = { ...checkIn, painConcern, symptomConcern }
  const flowState = getCheckInFlowState(answers)
  const flowProgress = getCheckInProgress(flowState, painConcern, symptomConcern)

  if (isSaving) {
    return (
      <div className="checkin-saving-state" data-tour="check-in-page" role="status" aria-live="polite">
        <span className="checkin-saving-spinner" aria-hidden="true" />
        <h1>Got it.</h1>
      </div>
    )
  }

  if (!selectedEvent) {
    return (
      <div className="saved-checkin" data-tour="check-in-page">
        <SectionHeading eyebrow={todayLabel} title={hasScheduledEventToday ? 'Check-in isn’t open yet.' : 'Nothing planned today.'} />
        {hasScheduledEventToday && <p>{restDayPlanned || hasAllDayWellnessEvent
          ? 'On a day off, check-in opens at noon.'
          : 'It opens 3 hours before each event.'}</p>}
      </div>
    )
  }

  if (isSavedToday) {
    const savedRecommendation = savedEntry?.recommendation
    return (
      <div className="saved-checkin checkin-result-page" data-tour="check-in-page">
        <header className="saved-checkin-header"><div><span>Ready for</span><h1>{selectedEventLabel}</h1><p>{selectedEvent?.time ? `${formatEventTime(selectedEvent.time)} · ${getTimeUntilEvent(selectedEvent)}` : 'All-day event'}</p></div><div className="saved-checkin-actions">{canPostCheckIn && <button className="primary-button compact-action" onClick={() => onOpenCheckout(selectedEvent)} type="button">Check out</button>}<button className="ghost-close" onClick={onEditToday} type="button">Edit check-in</button></div></header>
        {savedRecommendation ? <PlanSummary plan={savedRecommendation} /> : <section className="checkin-result-fallback"><SectionHeading eyebrow="Check-in saved" title="You’re checked in." /></section>}
      </div>
    )
  }

  return (
    <div className="checkin-experience" data-tour="check-in-page">
      <header className="checkin-context-header" data-tour="check-in-intro">
        <div><h1>How do you feel before {selectedEvent ? theEvent(selectedEvent) : 'training'}?</h1><p>{selectedEventLabel} · {selectedEvent?.time ? `${formatEventTime(selectedEvent.time)} · ${getTimeUntilEvent(selectedEvent)}` : 'Today'}</p></div>
        <FlowProgress current={flowProgress.current} label={flowProgress.label} total={3} />
      </header>

      <div className="checkin-layout">
        <main className="checkin-questionnaire">
          <section className="question-block" aria-labelledby="wellness-heading">
            <div className="question-block-heading"><span>NOW</span><div><h2 id="wellness-heading">Right now</h2></div></div>
            <div className="wellness-slider-grid">
              <Slider label="Energy" min={0} max={5} lowLabel="0 · Empty" highLabel="5 · Powerful" unit=" / 5" value={answers.energy} onChange={(value) => onUpdate('energy', value)} />
              <Slider label="Fatigue" min={0} max={5} lowLabel="0 · Fresh" highLabel="5 · Exhausted" unit=" / 5" value={answers.fatigue} onChange={(value) => onUpdate('fatigue', value)} />
              <Slider label="Soreness" min={0} max={5} lowLabel="0 · None" highLabel="5 · Severe" unit=" / 5" value={answers.soreness} onChange={(value) => onUpdate('soreness', value)} />
              <Slider label="Stress" min={0} max={5} lowLabel="0 · Calm" highLabel="5 · Overloaded" unit=" / 5" value={answers.stress} onChange={(value) => onUpdate('stress', value)} />
              {isFirstEventToday && <Slider label="Sleep quality" optional min={0} max={5} lowLabel="0 · Poor" highLabel="5 · Excellent" unit=" / 5" value={answers.sleepQuality} onChange={(value) => onUpdate('sleepQuality', value)} />}
              {isFirstEventToday && <Slider label="Sleep duration" optional min={0} max={10} step={0.5} lowLabel="0 hours" highLabel="10+ hours" formatValue={(value) => `${value} hr`} value={answers.sleep} onChange={(value) => onUpdate('sleep', value)} />}
              {asksLegHeaviness && <Slider label="Leg heaviness" optional min={0} max={5} lowLabel="0 · Normal" highLabel="5 · Very heavy" unit=" / 5" value={answers.legHeaviness} onChange={(value) => onUpdate('legHeaviness', value)} />}
            </div>
          </section>

          <section className="question-block safety-question">
            <div className="question-block-heading"><span>CHECK</span><div><h2>Does anything hurt?</h2></div></div>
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
            <div className="question-block-heading"><span>CHECK</span><div><h2>Feeling sick or noticing anything unusual?</h2></div></div>
            <BinaryChoice value={symptomConcern} onChange={(value) => { onUpdate('symptomConcern', value); onUpdate('illnessSymptoms', value ? null : 0) }} />
            {symptomConcern && <div className="symptom-impact"><Slider description="How much is this affecting you right now?" label="Symptom impact" min={1} max={5} lowLabel="1 · Barely" highLabel="5 · Strongly" value={checkIn.illnessSymptoms || null} formatValue={formatIllnessValue} onChange={(value) => onUpdate('illnessSymptoms', value)} /></div>}
          </section>
        </main>

        <aside className="checkin-context-rail">
          <div className="checkin-event-context"><strong>{selectedEventLabel}</strong><small>{selectedEvent?.time ? `${formatEventTime(selectedEvent.time)} · ${getTimeUntilEvent(selectedEvent)}` : 'All day'}</small><small>{selectedEvent ? getEventDetails(selectedEvent) : ''}</small></div>
          <LoggedToday dailyWellness={dailyWellness} unitSystem={unitSystem} />
        </aside>
      </div>

      <footer className="questionnaire-submit-bar"><div><strong>{flowState.complete ? 'Ready to save' : `${flowState.missing.length} answer${flowState.missing.length === 1 ? '' : 's'} remaining`}</strong>{!flowState.complete && flowState.nextPrompt && <span>{flowState.nextPrompt}</span>}</div><div className="questionnaire-submit-actions"><button className="secondary-button" onClick={() => { onUpdate('painConcern', true); requestAnimationFrame(() => document.querySelector('.pain-branch')?.scrollIntoView({ behavior: 'smooth', block: 'center' })) }} type="button">Flag a concern</button><button className="primary-button" disabled={isSaving || !flowState.complete} onClick={() => onSave(answers)} type="button">{isSaving ? 'Saving…' : 'See my plan'}</button></div></footer>
    </div>
  )
}

function BinaryChoice({ onChange, value }) {
  return <div className="binary-choice"><button aria-pressed={value === false} onClick={() => onChange(false)} type="button"><strong>No</strong></button><button aria-pressed={value === true} onClick={() => onChange(true)} type="button"><strong>Yes</strong></button></div>
}

function FlowProgress({ current, label, total }) {
  const progress = Math.round((current / total) * 100)
  return <div className="checkin-progress-status" role="status"><div><b>{label}</b><small>{current} of {total} done</small></div><span aria-hidden="true"><i style={{ width: `${progress}%` }} /></span></div>
}

function getCheckInProgress(flowState, painConcern, symptomConcern) {
  const snapshotMissing = flowState.missing.some((field) => ['energy', 'fatigue', 'soreness', 'stress'].includes(field))
  const painMissing = flowState.missing.some((field) => field === 'painConcern' || field === 'painLocation' || field.startsWith('painDetails.'))
  const symptomMissing = flowState.missing.some((field) => field === 'symptomConcern' || field === 'symptomImpact')
  const current = [!snapshotMissing, typeof painConcern === 'boolean' && !painMissing, typeof symptomConcern === 'boolean' && !symptomMissing].filter(Boolean).length
  const label = current === 3 ? 'All done' : current === 0 ? 'Not started' : current === 1 ? 'Next: anything hurting' : 'Last one'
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

function LoggedToday({ dailyWellness, unitSystem }) {
  const calories = getNutritionTotals(dailyWellness?.nutritionEntries).calories
  const water = Number(dailyWellness?.hydrationMl) >= 1 ? formatHydration(dailyWellness.hydrationMl, unitSystem) : 'none'
  return (
    <div className="daily-fuel-context">
      <strong>Logged today</strong>
      <small>Food: {calories ? `${Math.round(calories)} kcal` : 'none'}</small>
      <small>Water: {water}</small>
    </div>
  )
}
