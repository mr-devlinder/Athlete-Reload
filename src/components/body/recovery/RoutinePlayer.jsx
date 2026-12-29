import { useEffect, useMemo, useRef, useState } from 'react'
import { estimateRoutineSeconds } from '../../../domain/recovery/routineBuilder'
import { recordRoutinePainEvent } from '../../../lib/athleteData'
import { AppIcon } from '../../ui/AppIcon'
import { Dialog } from '../../ui/overlays/OverlayPrimitives'
import {
  buildCompletionPayload,
  buildSessionPayload,
  exerciseKey,
  findNextIndex,
  formatBodyArea,
  formatCue,
  formatElapsed,
  formatPrescription,
  formatSeconds,
  hydrateRoutineStep,
  titleCase,
} from './routineSession'

export function MobilityRoutinePlayer({ equipmentAvailable, latestCheckout, latestEvent, onBack, onComplete, onReportPain, onSave, onStart, origin, routine, routineRecordId }) {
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

  if (!exercises.length) return <section className="routine-player-shell glass-panel"><p className="recovery-error">This routine has no valid catalog movements.</p><button className="routine-back-button" onClick={onBack} type="button"><AppIcon name="back" size={17} />Back to Mobility</button></section>
  if (summary) return <RoutineSummary exercises={exercises} onBack={onBack} onSave={onSave ? saveRoutine : null} saved={saved} saving={saving} summary={summary} />

  return <section className="routine-player-shell glass-panel">
    <header className="routine-title-block"><button className="routine-back-button" onClick={onBack} type="button"><AppIcon name="back" size={17} />Back to Mobility</button><p className="eyebrow">{origin === 'saved' ? 'Saved routine' : 'Mobility routine'}</p><h1>{routine.routineName ?? routine.title}</h1><p>{routine.goal}</p><div><span>{Math.max(1, Math.round(plannedSeconds / 60))} min</span><span>{exercises.length} exercises</span><span>{Math.round(completed.size / exercises.length * 100)}% complete</span></div></header>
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
