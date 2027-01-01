import { useEffect, useMemo, useRef, useState } from 'react'
import { getSteps, routineSeconds } from '../../../domain/recovery/routineBuilder'
import { nameMuscles } from '../../../domain/recovery/routineIdea'
import { capitalize } from '../../../domain/voice/words'
import { bodyPainAreas } from '../../../data/bodyPainMap'
import { recordRoutinePainEvent } from '../../../lib/athleteData'
import { Chips } from '../../ui/Chips'
import { DialogShell } from '../../ui/DialogShell'
import { MuscleMap } from './MuscleMap'
import { amountText, buildCompletionPayload, buildSessionPayload, findNextIndex, formatSeconds, stepLabel } from './routineSession'

export function RoutinePlayer({ equipment, latestCheckout, latestEvent, onBack, onComplete, onReportPain, onSave, onStart, origin, recordId, routine }) {
  const steps = useMemo(() => getSteps(routine), [routine])
  const [index, setIndex] = useState(0)
  // ready, going, paused, done or resting
  const [phase, setPhase] = useState('ready')
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [completed, setCompleted] = useState([])
  const [skipped, setSkipped] = useState([])
  const [hurts, setHurts] = useState([])
  const [removedIds, setRemovedIds] = useState([])
  const [isReporting, setIsReporting] = useState(false)
  const [summary, setSummary] = useState(null)
  const [isSaved, setIsSaved] = useState(false)
  const session = useRef({ id: null, startedAt: null, starting: null })
  const step = steps[index]
  const plannedSeconds = routine.estimatedDurationSeconds ?? routineSeconds(routine.exercises ?? [])
  const isTicking = phase === 'going' || phase === 'resting'

  useEffect(() => {
    if (!isTicking || secondsLeft <= 0) return undefined
    const timer = window.setTimeout(() => {
      setSecondsLeft(secondsLeft - 1)
      if (secondsLeft === 1) setPhase(phase === 'resting' ? 'ready' : 'done')
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [isTicking, phase, secondsLeft])

  async function ensureStarted() {
    const current = session.current
    if (current.id || current.starting) return current.starting ?? current.id
    current.startedAt ??= new Date().toISOString()
    current.starting = Promise.resolve(onStart?.(buildSessionPayload({ equipment, latestCheckout, latestEvent, plannedSeconds, recordId, routine, startedAt: current.startedAt, steps })))
      .then((record) => { current.id = record?.id ?? null; return current.id })
      .catch(() => null)
      .finally(() => { current.starting = null })
    return current.starting
  }

  function start() {
    if (phase === 'ready') setSecondsLeft(step.seconds)
    setPhase('going')
    void ensureStarted()
  }

  function show(next, rest = 0) {
    setIndex(next)
    setSecondsLeft(rest)
    setPhase(rest ? 'resting' : 'ready')
  }

  async function move(wasDone) {
    await ensureStarted()
    const nextCompleted = wasDone ? [...new Set([...completed, step.key])] : completed
    const nextSkipped = wasDone ? skipped.filter((key) => key !== step.key) : [...new Set([...skipped, step.key])]
    setCompleted(nextCompleted)
    setSkipped(nextSkipped)
    const next = findNextIndex(steps, index, removedIds)
    if (next < 0) await finish({ completed: nextCompleted, skipped: nextSkipped })
    else show(next, wasDone ? steps[next].rest : 0)
  }

  async function finish({ completed: doneKeys, hurtEvents = hurts, skipped: skippedKeys, status }) {
    const { id, startedAt } = session.current
    const payload = buildCompletionPayload({ completed: doneKeys, finishedAt: new Date().toISOString(), hurtEvents, latestCheckout, latestEvent, plannedSeconds, routine, sessionId: id, skipped: skippedKeys, startedAt, status, steps })
    await onComplete?.(payload)
    setSummary(payload)
  }

  // Everything else that loads the same spot goes too.
  async function reportPain({ area, severity, type }) {
    const routineCompletionId = await ensureStarted()
    const event = { actionTaken: 'skip', bodyRegion: area, context: { painType: type, severity }, movementId: step.id, occurredAt: new Date().toISOString(), response: severity <= 3 ? 'mild_discomfort' : 'meaningful_pain', routineCompletionId, routineId: origin === 'saved' ? recordId : null, side: step.side ?? 'not_applicable', sourceCheckoutId: latestCheckout?.id ?? null }
    await recordRoutinePainEvent(event)
    await onReportPain?.({ ...event, area, checkoutId: latestCheckout?.id, exercise: step.name, severity, type })
    const hurtEvents = [...hurts, { ...event, exercise: step.name }]
    const removed = [...new Set([...removedIds, step.id, ...steps.filter((other) => other.muscles[0] && other.muscles[0] === step.muscles[0]).map(({ id }) => id)])]
    const nextSkipped = [...new Set([...skipped, ...steps.filter(({ id, key }) => removed.includes(id) && !completed.includes(key)).map(({ key }) => key)])]
    setHurts(hurtEvents)
    setRemovedIds(removed)
    setSkipped(nextSkipped)
    setIsReporting(false)
    const next = findNextIndex(steps, index, removed)
    if (next < 0) await finish({ completed, hurtEvents, skipped: nextSkipped, status: 'ended_for_pain' })
    else show(next)
  }

  if (!steps.length) return <section className="routine-player card"><p>The exercises in this routine aren’t in the app anymore.</p><button className="secondary-button" onClick={onBack} type="button">Back</button></section>
  if (summary) return <Summary isSaved={isSaved} onBack={onBack} onSave={onSave && (async () => setIsSaved(Boolean(await onSave({ equipment, generatedAt: routine.generatedAt, originalDurationSeconds: plannedSeconds, planType: routine.routineType, routine, title: routine.routineName }))))} steps={steps} summary={summary} />

  const isLast = findNextIndex(steps, index, removedIds) < 0
  return (
    <section className="routine-player card">
      <header>
        <button className="text-button" onClick={onBack} type="button">Stop</button>
        <p aria-live="polite">{index + 1} of {steps.length}</p>
      </header>
      <div aria-hidden="true" className="bar"><i style={{ width: `${(index / steps.length) * 100}%` }} /></div>

      {phase === 'resting' ? (
        <div className="routine-rest">
          <h2>Rest</h2>
          <strong role="timer">{formatSeconds(secondsLeft)}</strong>
          <p>Next: {step.name}, {stepLabel(step)}</p>
          <button className="primary-button" onClick={() => setPhase('ready')} type="button">I’m ready</button>
        </div>
      ) : (
        <>
          <div className="routine-step-title">
            <div><h2>{step.name}</h2><p>{[capitalize(stepLabel(step)), !step.seconds && amountText(step)].filter(Boolean).join(' · ')}</p></div>
            {step.seconds && <strong role="timer">{formatSeconds(phase === 'ready' ? step.seconds : secondsLeft)}</strong>}
          </div>
          <ExerciseGuide exercise={step} />
          <div className="routine-main-actions">
            {step.seconds && phase !== 'done'
              ? <button className="primary-button" onClick={phase === 'going' ? () => setPhase('paused') : start} type="button">{phase === 'going' ? 'Pause' : phase === 'paused' ? 'Keep going' : 'Start the timer'}</button>
              : <button className="primary-button" onClick={() => move(true)} type="button">{isLast ? 'Finish' : 'Done, next'}</button>}
          </div>
          <div className="routine-other-actions">
            {index > 0 && <button className="text-button" onClick={() => { setIndex(index - 1); setPhase('ready') }} type="button">Back</button>}
            <button className="text-button" onClick={() => move(false)} type="button">Skip</button>
            <button className="text-button routine-hurts" onClick={() => { if (phase === 'going') setPhase('paused'); setIsReporting(true) }} type="button">This hurts</button>
          </div>
        </>
      )}
      {isReporting && <HurtsDialog step={step} onClose={() => setIsReporting(false)} onSave={reportPain} />}
    </section>
  )
}

export function ExerciseGuide({ exercise }) {
  return (
    <div className="exercise-guide">
      <div>
        <ol>{exercise.steps.map((text) => <li key={text}>{text}</li>)}</ol>
        {exercise.feel && <section><h3>Where you’ll feel it</h3><p>{exercise.feel}</p></section>}
        {exercise.mistake && <section><h3>Watch out for</h3><p>{exercise.mistake}</p></section>}
        {(exercise.easier || exercise.harder) && (
          <details>
            <summary>Too hard or too easy?</summary>
            <p><b>Easier:</b> {exercise.easier}</p>
            <p><b>Harder:</b> {exercise.harder}</p>
          </details>
        )}
      </div>
      {exercise.muscles.length > 0 && <MuscleMap muscles={exercise.muscles} />}
    </div>
  )
}

const painTypes = ['Sharp', 'Aching', 'Pulling', 'Unstable', 'Numb or tingling']

// The likeliest spot on the side they're doing.
const guessArea = ({ painAreas, side }) => bodyPainAreas.find(({ id, side: areaSide }) => painAreas.some((area) => id.includes(area)) && (!side || [side, 'center'].includes(areaSide)))?.label ?? ''

function HurtsDialog({ onClose, onSave, step }) {
  const [area, setArea] = useState(() => guessArea(step))
  const [severity, setSeverity] = useState(null)
  const [type, setType] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  return (
    <DialogShell className="log-pain-dialog" description={`Stop doing ${step.name}. You’ll skip it, and anything else that works the same spot.`} onClose={onClose} title="What hurts?">
      <div className="log-pain">
        <label>Where?<select onChange={(event) => setArea(event.target.value)} value={area}><option disabled value="">Choose an area</option>{bodyPainAreas.map(({ id, label }) => <option key={id}>{label}</option>)}</select></label>
        <fieldset>
          <legend>How bad is it?</legend>
          <div className="log-pain-scale">{Array.from({ length: 10 }, (_, value) => value + 1).map((value) => <button aria-pressed={severity === value} key={value} onClick={() => setSeverity(value)} type="button">{value}</button>)}</div>
        </fieldset>
        <Chips label="What does it feel like?" onChange={setType} options={painTypes} value={type} />
        {(severity >= 8 || type === 'Numb or tingling' || type === 'Unstable') && <p className="log-pain-warning" role="alert">Stop the routine and get this checked before you train again.</p>}
        <button className="primary-button" disabled={!area || !severity || isSaving} onClick={() => { setIsSaving(true); void onSave({ area, severity, type }) }} type="button">Skip these</button>
      </div>
    </DialogShell>
  )
}

function Summary({ isSaved, onBack, onSave, steps, summary }) {
  const worked = nameMuscles([...new Set(steps.filter(({ key }) => summary.movementsCompleted.includes(key)).map(({ muscles }) => muscles[0]).filter(Boolean))].slice(0, 4))
  const minutes = Math.round(summary.actualDurationSeconds / 60)
  const isWhole = summary.movementsCompleted.length === steps.length
  return (
    <section className="routine-player card routine-summary">
      <h2>{isWhole ? 'All done' : summary.movementsCompleted.length ? 'You did part of it' : 'You stopped early'}</h2>
      {summary.movementsCompleted.length > 0 && <p>{minutes ? `${minutes} minute${minutes === 1 ? '' : 's'} on your ${worked}.` : `That worked your ${worked}.`}{isWhole ? '' : ` You did ${summary.movementsCompleted.length} of ${steps.length} sets.`}</p>}
      {summary.hurtEvents.length > 0 && <p>{summary.hurtEvents.map(({ exercise }) => exercise).join(' and ')} hurt, so it’s logged on Body. Tell your trainer if it’s still there tomorrow.</p>}
      <div className="routine-main-actions">
        {onSave && isWhole && <button className="secondary-button" disabled={isSaved} onClick={onSave} type="button">{isSaved ? 'Saved' : 'Save this routine'}</button>}
        <button className="primary-button" onClick={onBack} type="button">Close</button>
      </div>
    </section>
  )
}
