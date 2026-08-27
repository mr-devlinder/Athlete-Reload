import { useEffect, useMemo, useRef, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { AppIcon } from './AppIcon'
import { getMovementById } from '../domain/recovery/exerciseCatalog'
import { findRecoveryPlanForCheckout } from '../domain/recovery/recoveryPlanIdentity'
import { getRecoveryPriorities } from '../domain/recovery/recoveryPlanPresentation'
import { estimateRoutineSeconds, expandUnilateralMovement, normalizeRoutineType, replaySavedMobilityRoutine } from '../domain/recovery/routineBuilder'
import { recordRoutinePainEvent } from '../lib/athleteData'
import { DestinationCanvas, DestinationSection } from './layout/DestinationCanvas'
import { Dialog } from './overlays/OverlayPrimitives'

const ROUTINE_TYPES = [
  { id: 'session_recovery', icon: 'recovery', label: 'Session Recovery', description: 'Gentle mobility shaped by your latest checkout.' },
  { id: 'full_body', icon: 'readiness', label: 'Full Body Mobility', description: 'Balanced ankles, hips, trunk, and shoulders.' },
  { id: 'lower_body', icon: 'performance', label: 'Lower Body Mobility', description: 'Ankles, calves, hips, hamstrings, quads, and groin.' },
  { id: 'upper_body', icon: 'warmup', label: 'Upper Body Mobility', description: 'Upper back, shoulders, scapulae, wrists, and neck.' },
  { id: 'flexibility', icon: 'trend', label: 'Flexibility', description: 'Longer controlled holds without forced end range.' },
  { id: 'warm_up', icon: 'warmup', label: 'Warm-Up', description: 'Active mobility and progressive, low-fatigue preparation.' },
  { id: 'light_recovery', icon: 'sleep', label: 'Light Recovery', description: 'Very low-demand movement for an easier day.' },
  { id: 'custom_mobility', icon: 'spark', label: 'Custom Mobility', description: 'Focus the routine on body areas you choose.' },
]
const TIME_OPTIONS = [5, 8, 10, 15, 20]
const EQUIPMENT_OPTIONS = [
  { id: 'resistance_band', label: 'Resistance band' },
  { id: 'bench_or_chair', label: 'Bench or chair' },
  { id: 'foam_roller', label: 'Foam roller' },
  { id: 'massage_ball', label: 'Massage ball' },
]
const TARGET_OPTIONS = ['Hips', 'Hamstrings', 'Quads', 'Calves', 'Ankles', 'Shoulders', 'Upper back', 'Wrists']
function readBuilderStep() {
  try {
    const savedStep = Number(globalThis.sessionStorage?.getItem('athlete-reload:recovery-builder-step'))
    return savedStep >= 1 && savedStep <= 3 ? savedStep : 1
  } catch {
    return 1
  }
}

export function RecoveryView({
  checkouts = [],
  generatedPlan,
  generatedRoutine,
  generationStatus = 'idle',
  mobilityGenerationStatus = 'idle',
  onCompleteRoutine,
  onGenerateMobilityRoutine,
  onGenerateRecoveryPlan,
  onReportRoutinePain,
  onSaveRoutine,
  onStartRoutine,
  recentCompletion,
  recoveryPlans = [],
  savedRoutines = [],
  schedule = [],
}) {
  const latestCheckout = useMemo(() => [...checkouts].sort((a, b) => dateValue(b) - dateValue(a))[0] ?? null, [checkouts])
  const latestEvent = schedule.find((event) => event.id === latestCheckout?.eventId)
  const nextEvent = getNextEvent(schedule, latestEvent)
  const [routineType, setRoutineType] = useState('session_recovery')
  const [minutes, setMinutes] = useState(10)
  const [customMinutes, setCustomMinutes] = useState('')
  const [equipment, setEquipment] = useState([])
  const [targets, setTargets] = useState([])
  const [builderStep, setBuilderStep] = useState(readBuilderStep)
  const [savedOpen, setSavedOpen] = useState(false)
  const [selectedSavedId, setSelectedSavedId] = useState(null)
  const [activeRoutine, setActiveRoutine] = useState(null)
  const [activeRoutineRecordId, setActiveRoutineRecordId] = useState(null)
  const [routineOrigin, setRoutineOrigin] = useState('generated')
  const savedPlanRecord = findRecoveryPlanForCheckout(recoveryPlans, latestCheckout?.id)
  const savedPlan = hasRecoveryPlan(savedPlanRecord?.plan) ? {
    ...savedPlanRecord.plan,
    generatedAt: savedPlanRecord.generatedAt ?? savedPlanRecord.refreshedAt,
    recordType: 'recovery_plan',
    sourceCheckoutId: latestCheckout.id,
  } : null
  const generatedPlanForCheckout = !generatedPlan?.sourceCheckoutId || generatedPlan.sourceCheckoutId === latestCheckout?.id ? generatedPlan : null
  const currentPlan = savedPlan ?? (hasRecoveryPlan(generatedPlanForCheckout) ? generatedPlanForCheckout : null)

  useEffect(() => {
    if (!generatedRoutine) return
    setActiveRoutine(extractRoutine(generatedRoutine))
    setActiveRoutineRecordId(null)
    setRoutineOrigin('generated')
  }, [generatedRoutine])

  useEffect(() => {
    try { globalThis.sessionStorage?.setItem('athlete-reload:recovery-builder-step', String(builderStep)) } catch { /* storage can be unavailable in private contexts */ }
  }, [builderStep])

  const selectedMinutes = customMinutes ? Math.max(5, Math.min(30, Number(customMinutes) || minutes)) : minutes
  const selectedSaved = savedRoutines.find((routine) => routine.id === selectedSavedId)

  function toggleEquipment(id) {
    setEquipment((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  function generateRoutine() {
    setSelectedSavedId(null)
    onGenerateMobilityRoutine?.({
      equipmentAvailable: equipment,
      routineType,
      targetBodyParts: routineType === 'custom_mobility' ? targets : [],
      timeAvailableMinutes: selectedMinutes,
    })
  }

  function startSavedRoutine() {
    const routine = replaySavedMobilityRoutine(selectedSaved)
    if (!routine) return
    setActiveRoutine(routine)
    setActiveRoutineRecordId(selectedSaved.id)
    setRoutineOrigin('saved')
    setSavedOpen(false)
  }

  return (
    <DestinationCanvas description="Check in, address the priorities that matter, and prepare your body for what comes next." id="recovery" title="Recover with intention.">
      <DestinationSection className="recovery-view" destinationId="recovery" id="context" label="Recovery context">
      <section className="recovery-hero">
        <div>
          <p className="eyebrow">Recovery status</p>
          <h2>{currentPlan?.label ?? (latestCheckout ? 'Your session is ready for a recovery plan' : 'Complete checkout to start recovery')}</h2>
          <p className="recovery-hero-summary">{currentPlan?.summary ?? (latestCheckout ? 'Build priorities from the completed session and the event coming next.' : 'Recovery guidance begins with what actually happened in your session.')}</p>
        </div>
        <RecoveryHeroVisual checkout={latestCheckout} priorityCount={getRecoveryPriorities(currentPlan).length} />
        <RecoveryJourney checkout={latestCheckout} currentPlan={currentPlan} latestEvent={latestEvent} nextEvent={nextEvent} />
      </section>
      </DestinationSection>

      <DestinationSection className="recovery-view" destinationId="recovery" id="priorities" label="Recovery priorities">
        <RecoveryPlanPanel
          checkout={latestCheckout}
          event={latestEvent}
          loading={generationStatus === 'loading'}
          onGenerate={onGenerateRecoveryPlan}
          onViewMobility={() => { setRoutineType('session_recovery'); document.getElementById('recovery-mobility')?.scrollIntoView({ behavior: 'smooth' }) }}
          plan={currentPlan}
          status={generationStatus}
        />
      </DestinationSection>

      <DestinationSection className="recovery-view" destinationId="recovery" id="mobility" label="Mobility routines">
      {!activeRoutine && (
        <section className="mobility-builder glass-panel" role="tabpanel">
          <header className="mobility-builder-header">
            <div><p className="eyebrow">Mobility routines</p><h2>Build a routine that fits the moment.</h2><p>Choose a purpose, a real time budget, and only the equipment you actually have.</p></div>
            <button className="secondary-button" onClick={() => setSavedOpen((value) => !value)} type="button"><AppIcon name="folder" size={18} />Saved routines</button>
          </header>

          {savedOpen && (
            <div className="saved-routine-library">
              <strong>Saved Routines</strong>
              {savedRoutines.length ? savedRoutines.map((saved) => {
                const routine = extractRoutine(saved.routine)
                return <button aria-pressed={selectedSavedId === saved.id} className={selectedSavedId === saved.id ? 'selected' : ''} key={saved.id} onClick={() => setSelectedSavedId(saved.id)} type="button"><span><b>{saved.title ?? routine?.routineName ?? 'Mobility routine'}</b><small>{formatSavedRoutineMeta(routine)}</small></span><em>Select</em></button>
              }) : <p>No saved routines yet. Generate one and save its exact plan here.</p>}
              {selectedSaved && <button className="primary-button saved-routine-start" onClick={startSavedRoutine} type="button">Start Routine</button>}
            </div>
          )}

          <div className="mobility-steps">
            <div className="mobility-builder-progress" aria-label={`Routine setup, step ${builderStep} of 3`}>
              {[1, 2, 3].map((step) => <button aria-current={builderStep === step ? 'step' : undefined} className={builderStep >= step ? 'reached' : ''} key={step} onClick={() => step < builderStep && setBuilderStep(step)} type="button"><span>{step}</span><small>{step === 1 ? 'Purpose' : step === 2 ? 'Time' : 'Setup'}</small></button>)}
            </div>

            {builderStep === 1 && <div className="mobility-step-panel" key="purpose">
              <fieldset className="mobility-step"><legend>What should this routine help with?</legend><div className="mobility-type-grid">{ROUTINE_TYPES.map((option) => <button aria-pressed={routineType === option.id} className={routineType === option.id ? 'selected' : ''} key={option.id} onClick={() => setRoutineType(option.id)} type="button"><span className="mobility-type-icon"><AppIcon name={option.icon} size={20} /></span><strong>{option.label}</strong><small>{option.description}</small></button>)}</div></fieldset>
              {routineType === 'custom_mobility' && <fieldset className="mobility-step mobility-target-step"><legend>Choose at least one target area</legend><div className="mobility-choice-row">{TARGET_OPTIONS.map((target) => <button aria-pressed={targets.includes(target)} className={targets.includes(target) ? 'selected' : ''} key={target} onClick={() => setTargets((current) => current.includes(target) ? current.filter((item) => item !== target) : [...current, target])} type="button">{target}</button>)}</div></fieldset>}
            </div>}

            {builderStep === 2 && <div className="mobility-step-panel" key="time"><fieldset className="mobility-step"><legend>How much time do you actually have?</legend><p className="mobility-step-intro">A shorter routine you can finish is more useful than an ambitious one you skip.</p><div className="mobility-choice-row">{TIME_OPTIONS.map((value) => <button aria-pressed={!customMinutes && minutes === value} className={!customMinutes && minutes === value ? 'selected' : ''} key={value} onClick={() => { setMinutes(value); setCustomMinutes('') }} type="button">{value} min</button>)}<label className={customMinutes ? 'selected' : ''}>Custom<input aria-label="Custom minutes" inputMode="numeric" max="30" min="5" onChange={(event) => setCustomMinutes(event.target.value)} placeholder="min" type="number" value={customMinutes} /></label></div></fieldset></div>}

            {builderStep === 3 && <div className="mobility-step-panel" key="setup"><fieldset className="mobility-step"><legend>What equipment is within reach?</legend><p className="mobility-step-intro">Leave everything unselected for a bodyweight-only sequence.</p><div className="mobility-choice-row"><button aria-pressed={equipment.length === 0} className={equipment.length === 0 ? 'selected' : ''} onClick={() => setEquipment([])} type="button">Nothing</button>{EQUIPMENT_OPTIONS.map((option) => <button aria-pressed={equipment.includes(option.id)} className={equipment.includes(option.id) ? 'selected' : ''} key={option.id} onClick={() => toggleEquipment(option.id)} type="button">{option.label}</button>)}</div></fieldset><div className="mobility-build-summary"><span><AppIcon name="warmup" size={18} /><b>{ROUTINE_TYPES.find((option) => option.id === routineType)?.label}</b></span><span><AppIcon name="fatigue" size={18} /><b>{selectedMinutes} minutes</b></span><span><AppIcon name="folder" size={18} /><b>{equipment.length ? `${equipment.length} item${equipment.length === 1 ? '' : 's'}` : 'No equipment'}</b></span></div></div>}

            <div className="mobility-builder-actions">
              {builderStep > 1 ? <button className="secondary-button" onClick={() => setBuilderStep((step) => step - 1)} type="button"><AppIcon name="arrow" size={16} />Back</button> : <span />}
              {builderStep < 3 ? <button className="primary-button" disabled={builderStep === 1 && routineType === 'custom_mobility' && targets.length === 0} onClick={() => setBuilderStep((step) => step + 1)} type="button">Continue<AppIcon name="arrow" size={16} /></button> : <button className="primary-button mobility-generate-button" disabled={mobilityGenerationStatus === 'loading'} onClick={generateRoutine} type="button">{mobilityGenerationStatus === 'loading' ? 'Building routine…' : 'Build my routine'}<AppIcon name="arrow" size={16} /></button>}
            </div>
            {mobilityGenerationStatus === 'error' && <p className="recovery-error">The routine could not be generated. Try again when your connection is available.</p>}
            {recentCompletion?.completedAt && <p className="recovery-context-note">Last mobility routine completed {formatCompletionRecency(recentCompletion.completedAt)}.</p>}
          </div>
        </section>
      )}

      {activeRoutine && (
        <MobilityRoutinePlayer
          equipmentAvailable={equipment}
          latestCheckout={latestCheckout}
          latestEvent={latestEvent}
          onBack={() => { setActiveRoutine(null); setActiveRoutineRecordId(null) }}
          onComplete={onCompleteRoutine}
          onReportPain={onReportRoutinePain}
          onSave={routineOrigin === 'generated' ? onSaveRoutine : null}
          onStart={onStartRoutine}
          origin={routineOrigin}
          routine={activeRoutine}
          routineRecordId={activeRoutineRecordId}
        />
      )}
      </DestinationSection>
    </DestinationCanvas>
  )
}

function RecoveryHeroVisual({ checkout, priorityCount }) {
  return <div className="recovery-hero-visual" aria-hidden="true">
    <div className="recovery-orbit recovery-orbit-outer"><span /></div>
    <div className="recovery-orbit recovery-orbit-inner"><span /></div>
    <div className="recovery-visual-core"><AppIcon name="recovery" size={34} /><strong>{priorityCount || 'Ready'}</strong><small>{priorityCount ? `priorit${priorityCount === 1 ? 'y' : 'ies'}` : checkout ? 'checkout saved' : 'checkout needed'}</small></div>
    {checkout && <>
      <span className="recovery-visual-chip recovery-chip-water"><AppIcon name="sessions" size={17} />{checkout.actualMinutes ?? 0} min</span>
      <span className="recovery-visual-chip recovery-chip-sleep"><AppIcon name="performance" size={17} />{checkout.difficulty ?? 0}/10 effort</span>
      <span className="recovery-visual-chip recovery-chip-fuel"><AppIcon name="fatigue" size={17} />{checkout.postSoreness ?? 0}/5 sore</span>
    </>}
  </div>
}

function RecoveryJourney({ checkout, currentPlan, latestEvent, nextEvent }) {
  return <div className="recovery-journey" aria-label="Recovery runway">
    <article className={checkout ? 'complete' : 'empty'}>
      <span>01</span><div><small>Completed session</small><strong>{latestEvent?.title ?? checkout?.eventTitle ?? 'Checkout needed'}</strong><p>{checkout ? formatCheckoutDate(checkout.date) : 'Finish checkout to add real session context.'}</p></div>
    </article>
    <i aria-hidden="true"><AppIcon name="arrow" size={18} /></i>
    <article className={currentPlan ? 'current' : 'learning'}>
      <span>02</span><div><small>Current response</small><strong>{currentPlan?.label ?? 'Waiting for your response'}</strong><p>{currentPlan ? `${getRecoveryPriorities(currentPlan).length} actions prioritized` : 'No recovery readings are being assumed.'}</p></div>
    </article>
    <i aria-hidden="true"><AppIcon name="arrow" size={18} /></i>
    <article className={nextEvent ? 'upcoming' : 'empty'}>
      <span>03</span><div><small>What comes next</small><strong>{nextEvent?.title ?? 'No upcoming event'}</strong><p>{nextEvent ? formatCheckoutDate(nextEvent.date) : 'Your plan can stay recovery-led.'}</p></div>
    </article>
  </div>
}

function RecoveryPlanPanel({ checkout, event, loading, onGenerate, onViewMobility, plan, status }) {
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
    {!plan && <section className="recovery-plan-launch glass-panel"><div><p className="eyebrow">Recovery plan</p><h2>{checkout ? 'Turn your checkout into near-term priorities.' : 'Complete checkout to build a recovery plan.'}</h2><p>Fuel, fluids, sleep, symptom monitoring, and the next event belong here. Physical routines live in Mobility.</p>{status === 'error' && <p className="recovery-error" role="status">Your checkout is saved. Personalized guidance is unavailable right now, so please try again in a moment.</p>}</div><button className="primary-button" disabled={!checkout || loading} onClick={onGenerate} type="button">{loading ? 'Building…' : 'Build recovery plan'}</button></section>}
    {plan && <section className="recovery-plan-panel recovery-plan-only glass-panel"><header><div><p className="eyebrow"><AppIcon name="status" size={15} />Current recovery protocol</p><h2>Start with these actions</h2></div><span>{plan.generatedAt ? format(parseISO(plan.generatedAt), 'MMM d · h:mm a') : 'Current plan'}</span></header>
      <div className="recovery-plan-tab-panel" id="recovery-priorities-panel"><div className="recovery-priority-visual"><span><AppIcon name="recovery" size={25} /></span><div><strong>Highest value first</strong><small>Actions are ordered from the latest session and what comes next.</small></div></div>{priorities.length > 0 ? <div className="recovery-action-windows">{actionWindows.map((window) => <article className={`recovery-action-window ${window.tone}`} key={window.label}><span>{window.label}</span>{window.items.length ? <ul>{window.items.map((priority) => <li key={priority}>{priority}</li>)}</ul> : <p>No additional action is called out in this window.</p>}</article>)}</div> : <p className="recovery-empty-copy">Recheck how you feel before your next session.</p>}</div>
      {detailSections.length > 0 && <div className="recovery-plan-tab-panel recovery-accordion" id="recovery-details-panel">{detailSections.map((section, index) => <RecoveryDetailCard initiallyOpen={index === 0} key={section.id} section={section} />)}</div>}
      <div className="recovery-plan-tab-panel recovery-context-panel" id="recovery-context-panel"><CheckoutContext checkout={checkout} event={event} embedded /><details className="recovery-context-disclosure"><summary>What shaped this plan <AppIcon name="chevron" size={17} /></summary><p>{plan.contextFactors?.length ? plan.contextFactors.join(' · ') : 'Your completed session, current fatigue and soreness, pain response, and next scheduled event.'}</p></details></div>
      <footer className="recovery-plan-actions"><span><AppIcon name="shield" size={16} />Saved for this checkout</span><button className="recovery-plan-mobility-button" onClick={onViewMobility} type="button">View Mobility<AppIcon name="arrow" size={17} /></button></footer></section>}
  </div>
}

function hasRecoveryPlan(plan) {
  return Boolean(plan && (
    plan.recordType === 'recovery_plan'
    || plan.generationSource === 'ai'
    || ['personalized', 'gemini', 'openrouter'].includes(plan._source)
  ))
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

function MobilityRoutinePlayer({ equipmentAvailable, latestCheckout, latestEvent, onBack, onComplete, onReportPain, onSave, onStart, origin, routine, routineRecordId }) {
  const exercises = useMemo(() => (routine?.exercises ?? []).flatMap(hydrateRoutineStep), [routine])
  const [index, setIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [timerState, setTimerState] = useState('idle')
  const [readyForNext, setReadyForNext] = useState(false)
  const [completed, setCompleted] = useState(() => new Set())
  const [skipped, setSkipped] = useState(() => new Set())
  const [hurtEvents, setHurtEvents] = useState([])
  const [removedIds, setRemovedIds] = useState(() => new Set())
  const [startedAt, setStartedAt] = useState(null)
  const [sessionId, setSessionId] = useState(null)
  const startedAtRef = useRef(null)
  const sessionIdRef = useRef(null)
  const startPromiseRef = useRef(null)
  const [summary, setSummary] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [hurtOpen, setHurtOpen] = useState(false)
  const [painDetail, setPainDetail] = useState({ area: '', severity: '', type: '' })
  const current = exercises[index]
  const currentSide = /^(left|right)$/i.test(String(current?.side ?? '')) ? titleCase(current.side) : null
  const prescription = current?.prescription ?? {}
  const isTimed = current?.prescriptionType === 'time'
  const plannedSeconds = routine.estimatedDurationSeconds ?? estimateRoutineSeconds(exercises)

  useEffect(() => {
    if (timerState !== 'running' || secondsLeft <= 0) return undefined
    const timer = window.setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [secondsLeft, timerState])

  useEffect(() => {
    if (timerState === 'running' && secondsLeft === 0) { setTimerState('complete'); setReadyForNext(true) }
  }, [secondsLeft, timerState])

  async function ensureStarted() {
    if (sessionIdRef.current) return sessionIdRef.current
    if (startPromiseRef.current) return startPromiseRef.current

    const now = startedAtRef.current ?? new Date().toISOString()
    if (!startedAtRef.current) {
      startedAtRef.current = now
      setStartedAt(now)
    }

    const startPromise = Promise.resolve(onStart?.(buildSessionPayload({ exercises, latestCheckout, latestEvent, plannedSeconds, routine, routineRecordId, startedAt: now, equipmentAvailable })))
      .then((record) => {
        const id = record?.id ?? null
        sessionIdRef.current = id
        setSessionId(id)
        return id
      })
      .catch(() => null)
      .finally(() => { startPromiseRef.current = null })

    startPromiseRef.current = startPromise
    return startPromise
  }

  function startTimer() {
    if (secondsLeft === 0 || timerState === 'idle' || timerState === 'complete') setSecondsLeft(Number(prescription.durationSeconds ?? current.durationSeconds ?? 30))
    setReadyForNext(false)
    setTimerState('running')
    void ensureStarted()
  }

  async function markDone() {
    await ensureStarted()
    setReadyForNext(true)
  }

  function nextSideOrExercise(status = 'completed') {
    const key = exerciseKey(current)
    const nextCompleted = new Set(completed)
    const nextSkipped = new Set(skipped)
    if (status === 'completed') nextCompleted.add(key)
    else nextSkipped.add(key)
    setCompleted(nextCompleted)
    setSkipped(nextSkipped)
    const nextIndex = findNextIndex(exercises, index, removedIds)
    if (nextIndex < 0) { finishRoutine(nextCompleted, nextSkipped); return }
    setIndex(nextIndex)
    resetExerciseState()
  }

  async function finishRoutine(finalCompleted = completed, finalSkipped = skipped, statusOverride, finalHurtEvents = hurtEvents) {
    const finishedAt = new Date().toISOString()
    const actualSeconds = startedAt ? Math.max(0, Math.round((Date.now() - new Date(startedAt).getTime()) / 1000)) : 0
    const payload = buildCompletionPayload({ actualSeconds, completed: finalCompleted, exercises, finishedAt, hurtEvents: finalHurtEvents, latestCheckout, latestEvent, plannedSeconds, routine, sessionId, skipped: finalSkipped, startedAt, statusOverride })
    setSaving(true)
    await onComplete?.(payload)
    setSaving(false)
    setSummary(payload)
  }

  async function skipCurrent() {
    await ensureStarted()
    nextSideOrExercise('skipped')
  }

  async function reportHurt() {
    setTimerState((value) => value === 'running' ? 'paused' : value)
    setPainDetail({ area: current?.targetAreas?.join(', ') ?? current?.bodyRegions?.join(', ') ?? '', severity: '', type: '' })
    setHurtOpen(true)
  }

  async function submitPain() {
    const activeSessionId = await ensureStarted()
    const event = { routineCompletionId: activeSessionId, routineId: origin === 'saved' ? routineRecordId : null, sourceCheckoutId: latestCheckout?.id ?? null, movementId: current.id, bodyRegion: painDetail.area, side: currentSide?.toLowerCase() ?? 'not_applicable', response: Number(painDetail.severity) <= 3 ? 'mild_discomfort' : 'meaningful_pain', actionTaken: 'skip', occurredAt: new Date().toISOString(), context: { painType: painDetail.type, severity: Number(painDetail.severity) || null } }
    await recordRoutinePainEvent(event)
    await onReportPain?.({ ...event, area: painDetail.area, checkoutId: latestCheckout?.id, exercise: current.name, severity: Number(painDetail.severity), type: painDetail.type })
    const nextEvents = [...hurtEvents, event]
    setHurtEvents(nextEvents)
    const sensitive = new Set(current.painSensitiveRegions)
    const removed = new Set(removedIds)
    exercises.slice(index + 1).forEach((movement) => { if (movement.painSensitiveRegions.some((region) => sensitive.has(region))) removed.add(movement.id) })
    setRemovedIds(removed)
    setHurtOpen(false)
    const nextSkipped = new Set(skipped).add(exerciseKey(current))
    exercises.filter((movement) => removed.has(movement.id)).forEach((movement) => nextSkipped.add(exerciseKey(movement)))
    setSkipped(nextSkipped)
    const nextIndex = findNextIndex(exercises, index, removed)
    if (nextIndex < 0) { setHurtEvents(nextEvents); finishRoutine(completed, nextSkipped, 'ended_for_pain', nextEvents); return }
    setIndex(nextIndex)
    resetExerciseState()
  }

  async function saveRoutine() {
    setSaving(true)
    const result = await onSave?.({ routine: { ...routine, exercises }, title: routine.routineName ?? routine.title, planType: routine.routineType, generatedAt: routine.generatedAt ?? new Date().toISOString(), equipment: equipmentAvailable, originalDurationSeconds: plannedSeconds })
    setSaving(false)
    setSaved(Boolean(result))
  }

  function goPrevious() {
    if (index <= 0) return
    setIndex(index - 1)
    resetExerciseState()
  }

  function resetExerciseState() { setSecondsLeft(0); setTimerState('idle'); setReadyForNext(false) }

  if (!exercises.length) return <section className="routine-player-shell glass-panel"><p className="recovery-error">This routine has no valid catalog movements.</p><button className="routine-back-button" onClick={onBack} type="button"><span aria-hidden="true">←</span>Back to Mobility</button></section>
  if (summary) return <RoutineSummary exercises={exercises} onBack={onBack} onSave={onSave ? saveRoutine : null} saved={saved} saving={saving} summary={summary} />

  return <section className="routine-player-shell glass-panel">
    <header className="routine-title-block"><button className="routine-back-button" onClick={onBack} type="button"><span aria-hidden="true">←</span>Back to Mobility</button><p className="eyebrow">{origin === 'saved' ? 'Saved routine' : 'Mobility routine'}</p><h1>{routine.routineName ?? routine.title}</h1><p>{routine.goal}</p><div><span>{Math.max(1, Math.round(plannedSeconds / 60))} min</span><span>{exercises.length} exercises</span><span>{Math.round(completed.size / exercises.length * 100)}% complete</span></div></header>
    <details className="routine-plan-dropdown"><summary>View Routine Plan <span>{exercises.length} movements</span></summary><ol>{exercises.map((exercise, position) => <li className={position === index ? 'active' : ''} key={exerciseKey(exercise)}><b>{position + 1}</b><span><strong>{exercise.name}</strong><small>{formatBodyArea(exercise)} · {formatPrescription(exercise)}</small></span></li>)}</ol></details>
    <div className="routine-player-progress"><span>Exercise {index + 1} of {exercises.length}</span><div><i style={{ width: `${(index + 1) / exercises.length * 100}%` }} /></div></div>
    <article className="active-movement-card">
      <header><div><p>{currentSide ? `${currentSide} side` : formatBodyArea(current)}</p><h2>{current.name}</h2><span>{formatBodyArea(current)}</span></div><div className="movement-prescription">{isTimed ? <strong>{formatSeconds(timerState === 'idle' ? prescription.durationSeconds : secondsLeft)}</strong> : <strong>{prescription.reps} reps{current.unilateral ? ' each side' : ''}</strong>}<small>{currentSide ? `${currentSide} side` : current.prescriptionType === 'time' ? 'controlled hold' : 'controlled pace'}</small></div></header>
      <section className="movement-how"><h3>How to Perform</h3><p>{current.instructions}</p></section>
      <div className="movement-cue-grid"><section><h3>You Should Feel</h3><ul>{current.shouldFeel.slice(0, 3).map((item) => <li key={item}>{formatCue(item)}</li>)}</ul></section><section><h3>Avoid</h3><ul>{current.avoid.slice(0, 3).map((item) => <li key={item}>{formatCue(item)}</li>)}</ul></section></div>
      <div className="routine-bottom-controls">
        <div className="routine-secondary-controls">{index > 0 && <button onClick={goPrevious} type="button">Previous</button>}<button onClick={skipCurrent} type="button">Skip</button><button className="hurt-control" onClick={reportHurt} type="button">This Hurts</button></div>
        <div className={`routine-primary-controls${isTimed && timerState === 'paused' ? ' routine-primary-controls-paired' : ''}`}>
          {isTimed && timerState === 'idle' && <button className="primary-button" onClick={startTimer} type="button">Start</button>}
          {isTimed && timerState === 'running' && <button className="primary-button" onClick={() => setTimerState('paused')} type="button">Pause</button>}
          {isTimed && timerState === 'paused' && <><button className="secondary-button" onClick={() => { setSecondsLeft(prescription.durationSeconds); setTimerState('idle') }} type="button">Restart</button><button className="primary-button" onClick={() => setTimerState('running')} type="button">Resume</button></>}
          {!isTimed && !readyForNext && <button className="primary-button" onClick={markDone} type="button">Done</button>}
          {readyForNext && <button className="primary-button" disabled={saving} onClick={() => nextSideOrExercise('completed')} type="button">{index === exercises.length - 1 ? 'Finish Routine' : 'Next Exercise'}</button>}
        </div>
      </div>
    </article>
    {hurtOpen && <Dialog className="routine-hurt-overlay" eyebrow="Stop this movement" onClose={() => setHurtOpen(false)} open title="This should not hurt."><section className="routine-hurt-modal"><p>The timer is paused. Add a short note so this movement and similar remaining options can be stopped.</p><label>Where?<input onChange={(event) => setPainDetail((value) => ({ ...value, area: event.target.value }))} value={painDetail.area} /></label><label>What does it feel like?<select onChange={(event) => setPainDetail((value) => ({ ...value, type: event.target.value }))} value={painDetail.type}><option value="">Choose</option><option>Sharp</option><option>Aching</option><option>Pulling</option><option>Unstable</option><option>Numb or tingling</option></select></label><label>Pain level<select onChange={(event) => setPainDetail((value) => ({ ...value, severity: event.target.value }))} value={painDetail.severity}><option value="">Optional</option>{Array.from({ length: 10 }, (_, value) => <option key={value + 1}>{value + 1}</option>)}</select></label><div className="routine-hurt-actions"><button className="secondary-button" onClick={() => setHurtOpen(false)} type="button">Cancel</button><button className="primary-button" onClick={submitPain} type="button">Stop and skip</button></div></section></Dialog>}
  </section>
}

function RoutineSummary({ onBack, onSave, saved, saving, summary }) {
  return <section className="routine-complete-card"><p className="eyebrow">Routine Complete</p><h2>{formatElapsed(summary.actualDurationSeconds)} completed</h2><div><span><strong>{summary.movementsCompleted.length} of {summary.exerciseCount}</strong> exercises completed</span><span><strong>{summary.completionPercentage}%</strong> completion</span></div>{summary.hurtEvents.length > 0 && <p>You stopped {summary.hurtEvents.length} exercise{summary.hurtEvents.length === 1 ? '' : 's'} because it hurt.</p>}<footer>{onSave && <button className="secondary-button" disabled={saving || saved} onClick={onSave} type="button">{saved ? 'Routine Saved' : saving ? 'Saving…' : 'Save Routine'}</button>}<button className="primary-button" onClick={onBack} type="button">Done</button></footer></section>
}

function hydrateExercise(selection) {
  const movement = getMovementById(selection?.movementId ?? selection?.id)
  if (!movement) return null
  const prescription = selection.prescription ?? selection.dose ?? movement.prescription
  const normalized = movement.prescriptionType === 'time'
    ? { type: 'time', durationSeconds: Number(prescription.durationSeconds) || movement.defaults.durationSeconds, sets: Number(prescription.sets) || 1, restSeconds: Number(prescription.restSeconds) || 0 }
    : { type: 'reps', reps: Number(prescription.reps) || movement.defaults.reps, sets: Number(prescription.sets) || 1, restSeconds: Number(prescription.restSeconds) || 0, secondsPerRep: movement.defaults.secondsPerRep }
  return { ...movement, prescription: normalized, side: selection?.side ?? movement.side }
}

function hydrateRoutineStep(selection) {
  const movement = hydrateExercise(selection)
  return expandUnilateralMovement(movement)
}

function buildSessionPayload({ exercises, latestCheckout, latestEvent, plannedSeconds, routine, routineRecordId, startedAt, equipmentAvailable }) {
  return { routineId: routineRecordId, routineType: normalizeRoutineType(routine.routineType), generatedAt: routine.generatedAt ?? new Date().toISOString(), startedAt, plannedDurationSeconds: plannedSeconds, selectedTimeSeconds: plannedSeconds, movementIds: exercises.map((exercise) => exercise.id), movementOrder: exercises.map(exerciseKey), plannedPrescription: exercises.map((exercise) => ({ movementId: exercise.id, side: exercise.side ?? null, prescription: exercise.prescription })), associatedEventId: latestEvent?.id ?? null, sourceCheckoutId: latestCheckout?.id ?? null, equipment: equipmentAvailable, statedGoal: routine.goal, status: 'in_progress', generationContext: { catalogVersion: exercises[0]?.catalogVersion ?? null, origin: routineRecordId ? 'saved' : 'generated' }, routineSnapshot: { ...routine, exercises } }
}

function buildCompletionPayload({ actualSeconds, completed, exercises, finishedAt, hurtEvents, latestCheckout, latestEvent, plannedSeconds, routine, sessionId, skipped, startedAt, statusOverride }) {
  const completedExercises = exercises.filter((exercise) => completed.has(exerciseKey(exercise)))
  const skippedExercises = exercises.filter((exercise) => skipped.has(exerciseKey(exercise)))
  const movementsCompleted = completedExercises.map(exerciseKey)
  const movementsSkipped = skippedExercises.map(exerciseKey)
  const exerciseStatuses = exercises.map((exercise) => ({ movementId: exercise.id, side: exercise.side ?? null, status: completed.has(exerciseKey(exercise)) ? 'completed' : skipped.has(exerciseKey(exercise)) ? 'skipped' : 'not_started' }))
  return { id: sessionId, type: 'mobility_routine', routineType: normalizeRoutineType(routine.routineType), generatedAt: routine.generatedAt ?? null, startedAt, finishedAt, completedAt: finishedAt, plannedDurationSeconds: plannedSeconds, selectedTimeSeconds: plannedSeconds, actualDurationSeconds: actualSeconds, actualSeconds, movementIds: exercises.map((exercise) => exercise.id), movementOrder: exercises.map(exerciseKey), plannedPrescription: exercises.map((exercise) => ({ movementId: exercise.id, side: exercise.side ?? null, prescription: exercise.prescription })), completedPrescription: completedExercises.map((exercise) => ({ movementId: exercise.id, side: exercise.side ?? null, prescription: exercise.prescription })), movementsCompleted, movementsSkipped, exerciseStatuses, skipEvents: skippedExercises.map((exercise) => ({ movementId: exercise.id, side: exercise.side ?? null, occurredAt: finishedAt })), completionPercentage: exercises.length ? Math.round(movementsCompleted.length / exercises.length * 100) : 0, hurtEvents, associatedEventId: latestEvent?.id ?? null, sourceCheckoutId: latestCheckout?.id ?? null, statedGoal: routine.goal, status: statusOverride ?? (hurtEvents.length && movementsCompleted.length === 0 ? 'ended_for_pain' : movementsCompleted.length === exercises.length ? 'completed' : 'partial'), exerciseCount: exercises.length, generationContext: { catalogVersion: exercises[0]?.catalogVersion ?? null }, details: { type: 'mobility_routine', routineSnapshot: { ...routine, exercises } } }
}

function extractRoutine(value) { return value?.routine?.routine ?? value?.routine ?? value?.plan?.routine ?? (value?.exercises ? value : null) }
function exerciseKey(exercise) { return `${exercise.id}:${String(exercise.side ?? 'both').toLowerCase()}` }
function findNextIndex(exercises, currentIndex, removedIds) { for (let next = currentIndex + 1; next < exercises.length; next += 1) if (!removedIds.has(exercises[next].id)) return next; return -1 }
function formatBodyArea(exercise) { return exercise.targetAreas?.slice(0, 2).map(titleCase).join(' · ') || exercise.bodyRegions?.map(titleCase).join(' · ') || 'Full body' }
function formatPrescription(exercise) { const side = /^(left|right)$/i.test(String(exercise.side ?? '')) ? ` · ${titleCase(exercise.side)}` : exercise.unilateral ? ' each side' : ''; return exercise.prescriptionType === 'time' ? `${exercise.prescription.durationSeconds} sec${side}` : `${exercise.prescription.reps} reps${side}` }
function formatSeconds(value) { const seconds = Math.max(0, Number(value) || 0); return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}` }
function formatElapsed(value) { const seconds = Math.max(0, Number(value) || 0); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` }
function formatSavedRoutineMeta(routine) { if (!routine) return 'Unavailable'; const exercises = routine.exercises?.length ?? 0; const seconds = routine.estimatedDurationSeconds ?? estimateRoutineSeconds((routine.exercises ?? []).map(hydrateExercise).filter(Boolean)); return `${Math.max(1, Math.round(seconds / 60))} min · ${exercises} exercises` }
function titleCase(value) { return String(value).replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase()) }
function formatCue(value) { const text = String(value ?? '').trim().replace(/\s+/g, ' '); if (!text) return ''; const sentence = `${text.charAt(0).toUpperCase()}${text.slice(1)}`; return /[.!?]$/.test(sentence) ? sentence : `${sentence}.` }
function dateValue(item) { return new Date(item?.createdAt ?? `${item?.date ?? '1970-01-01'}T12:00:00`).getTime() }
function formatCheckoutDate(date) { return date ? format(parseISO(`${date}T12:00:00`), 'MMM d, yyyy') : '' }
function formatCompletionRecency(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'recently' : format(date, 'MMM d · h:mm a') }
function getNextEvent(schedule, currentEvent) { const current = Math.max(Date.now(), currentEvent ? new Date(`${currentEvent.date}T${currentEvent.time ?? '12:00'}`).getTime() : 0); return [...schedule].filter((event) => new Date(`${event.date}T${event.time ?? '12:00'}`).getTime() > current).sort((a, b) => new Date(`${a.date}T${a.time ?? '12:00'}`) - new Date(`${b.date}T${b.time ?? '12:00'}`))[0] ?? null }
