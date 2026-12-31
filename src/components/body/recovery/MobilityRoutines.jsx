import { useEffect, useRef, useState } from 'react'
import { areaLabel } from '../../../domain/painTrail'
import { replaySavedMobilityRoutine } from '../../../domain/recovery/routineBuilder'
import { AppIcon } from '../../ui/AppIcon'
import { formatCompletionRecency } from './recoveryRecords'
import { MobilityRoutinePlayer } from './RoutinePlayer'
import { extractRoutine, formatSavedRoutineMeta } from './routineSession'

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

export function MobilityRoutines({
  generatedRoutine,
  latestCheckout,
  latestEvent,
  mobilityGenerationStatus = 'idle',
  onCompleteRoutine,
  onGenerateMobilityRoutine,
  onReportRoutinePain,
  onSaveRoutine,
  onStartRoutine,
  recentCompletion,
  savedRoutines = [],
  skippedAreas = [],
}) {
  const [routineType, setRoutineType] = useState('session_recovery')
  const [minutes, setMinutes] = useState(10)
  const [customMinutes, setCustomMinutes] = useState('')
  const [equipment, setEquipment] = useState([])
  const [targets, setTargets] = useState([])
  const [isBuilding, setIsBuilding] = useState(false)
  const [builderStep, setBuilderStep] = useState(readBuilderStep)
  const [savedOpen, setSavedOpen] = useState(false)
  const [selectedSavedId, setSelectedSavedId] = useState(null)
  const [activeRoutine, setActiveRoutine] = useState(null)
  const [activeRoutineRecordId, setActiveRoutineRecordId] = useState(null)
  const [routineOrigin, setRoutineOrigin] = useState('generated')
  // A routine built on an earlier visit doesn't reopen by itself.
  const seenRoutine = useRef(generatedRoutine)
  const top = useRef(null)

  useEffect(() => {
    if (!generatedRoutine || generatedRoutine === seenRoutine.current) return
    seenRoutine.current = generatedRoutine
    setActiveRoutine(extractRoutine(generatedRoutine))
    setActiveRoutineRecordId(null)
    setRoutineOrigin('generated')
  }, [generatedRoutine])

  useEffect(() => {
    try { globalThis.sessionStorage?.setItem('athlete-reload:recovery-builder-step', String(builderStep)) } catch { /* storage can be unavailable in private contexts */ }
  }, [builderStep])

  useEffect(() => {
    if (activeRoutine) top.current?.scrollIntoView({ block: 'start' })
  }, [activeRoutine])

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

  function startQuickRoutine() {
    setSelectedSavedId(null)
    onGenerateMobilityRoutine?.({ equipmentAvailable: [], routineType: 'light_recovery', timeAvailableMinutes: 10 })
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
    <div className="recovery-view" ref={top}>
      {!activeRoutine && (
        <div className="card mobility-quick">
          <div>
            <h2 className="section-title">Comfort and mobility</h2>
            <p>10 easy minutes{skippedAreas.length ? `, skips your ${joinAreas(skippedAreas)}` : ''}</p>
          </div>
          <div>
            <button className="text-button" aria-expanded={isBuilding} onClick={() => setIsBuilding((value) => !value)} type="button">{isBuilding ? 'Close' : 'Choose another'}</button>
            <button className="secondary-button" onClick={startQuickRoutine} type="button">Start</button>
          </div>
          {!isBuilding && mobilityGenerationStatus === 'error' && <p className="recovery-error">No routine fits around what hurts today.</p>}
        </div>
      )}

      {!activeRoutine && isBuilding && (
        <section className="mobility-builder glass-panel" role="tabpanel">
          <header className="mobility-builder-header">
            <h3 className="section-title">Build a routine</h3>
            <button className="secondary-button" onClick={() => setSavedOpen((value) => !value)} type="button"><AppIcon name="folder" size={18} />Saved</button>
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
            {mobilityGenerationStatus === 'error' && <p className="recovery-error">No routine fits those choices. Try a different focus, time, or equipment.</p>}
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
    </div>
  )
}

function joinAreas(ids) {
  const names = ids.map((id) => areaLabel(id).toLowerCase())
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
}
