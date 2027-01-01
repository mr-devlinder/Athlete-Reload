import { useEffect, useState } from 'react'
import { getRoutineIdea } from '../../../domain/recovery/routineIdea'
import { replaySavedRoutine } from '../../../domain/recovery/routineBuilder'
import { Chips } from '../../ui/Chips'
import { RoutinePlayer } from './RoutinePlayer'
import { describeRoutine } from './routineSession'

const TIMES = [5, 10, 15, 20].map((value) => ({ label: `${value} min`, value }))
const KINDS = [
  { label: 'Warm up', value: 'warm_up' },
  { label: 'Loosen up', value: 'session_recovery' },
  { label: 'Get more flexible', value: 'flexibility' },
  { label: 'Get stronger', value: 'strength' },
  { label: 'Whole body', value: 'full_body' },
  { label: 'Lower body', value: 'lower_body' },
  { label: 'Upper body', value: 'upper_body' },
  { label: 'Pick areas', value: 'custom_mobility' },
]
const AREAS = {
  Hips: ['hip-flexors', 'gluteal'], Groin: ['adductors'], Hamstrings: ['hamstring'], Quads: ['quadriceps'], 'Calves and ankles': ['calves', 'tibialis', 'feet'],
  Core: ['abs', 'obliques'], 'Lower back': ['lower-back'], 'Upper back': ['upper-back'], Shoulders: ['deltoids'], Chest: ['chest'], Neck: ['neck', 'trapezius'], Wrists: ['forearm'],
}
const EQUIPMENT = [{ label: 'Band', value: 'resistance_band' }, { label: 'Bench or chair', value: 'bench_or_chair' }]

const toggle = (list, item) => (list.includes(item) ? list.filter((other) => other !== item) : [...list, item])

export function Routines({ checkouts, latestCheckout, latestEvent, painAreas = [], profile, savedRoutines = [], schedule, onBuild, onComplete, onPlayingChange, onReportPain, onSave, onStart }) {
  const [minutes, setMinutes] = useState(10)
  const [equipment, setEquipment] = useState([])
  const [isChoosing, setIsChoosing] = useState(false)
  const [kind, setKind] = useState('')
  const [areas, setAreas] = useState([])
  const [playing, setPlaying] = useState(null)
  const [isEmpty, setIsEmpty] = useState(false)
  const idea = getRoutineIdea({ checkouts, painAreas, profile, schedule })

  const isPlaying = Boolean(playing)
  useEffect(() => {
    onPlayingChange?.(isPlaying)
    if (isPlaying) window.scrollTo({ behavior: 'instant', top: 0 })
  }, [isPlaying, onPlayingChange])

  function play(choice) {
    const routine = onBuild({ equipment, minutes, ...choice })
    setIsEmpty(!routine)
    if (routine) setPlaying({ origin: 'generated', routine })
  }

  if (playing) return (
    <RoutinePlayer equipment={equipment} latestCheckout={latestCheckout} latestEvent={latestEvent} onBack={() => setPlaying(null)} onComplete={onComplete} onReportPain={onReportPain} onSave={playing.origin === 'generated' ? onSave : null} onStart={onStart} origin={playing.origin} recordId={playing.recordId ?? null} routine={playing.routine} />
  )

  const canBuild = kind && (kind !== 'custom_mobility' || areas.length > 0)
  return (
    <div className="routines card">
      <h2 className="section-title">{idea.title}</h2>
      <p>{idea.why}</p>
      <Chips label="How long have you got?" onChange={(value) => setMinutes(value || minutes)} options={TIMES} value={minutes} />
      <div className="routines-actions">
        <button className="primary-button" onClick={() => play(idea)} type="button">Start</button>
        <button aria-expanded={isChoosing} className="text-button" onClick={() => setIsChoosing(!isChoosing)} type="button">{isChoosing ? 'Close' : 'Something else'}</button>
      </div>
      {isEmpty && <p role="alert">{painAreas.length ? 'Everything that fits would load something that hurts. Pick other areas, or rest today.' : 'No exercises fit that. Try another area or add equipment.'}</p>}

      {isChoosing && (
        <div className="routines-choices">
          <Chips label="What do you want to do?" onChange={setKind} options={KINDS} value={kind} />
          {kind === 'custom_mobility' && <ManyChips chosen={areas} label="Which areas?" onToggle={(area) => setAreas(toggle(areas, area))} options={Object.keys(AREAS).map((area) => ({ label: area, value: area }))} />}
          <ManyChips chosen={equipment} label="Got any of these?" onToggle={(item) => setEquipment(toggle(equipment, item))} options={EQUIPMENT} />
          <button className="secondary-button" disabled={!canBuild} onClick={() => play({ focus: idea.focus, routineType: kind, targets: kind === 'custom_mobility' ? areas.flatMap((area) => AREAS[area]) : [] })} type="button">Build it</button>

          {savedRoutines.length > 0 && (
            <section>
              <h3>Saved</h3>
              <ul className="routines-saved">
                {savedRoutines.map((saved) => {
                  const routine = replaySavedRoutine(saved)
                  return <li key={saved.id}><span>{saved.title || routine?.routineName || 'Routine'}<small>{describeRoutine(routine)}</small></span><button className="secondary-button compact-action" disabled={!routine} onClick={() => setPlaying({ origin: 'saved', recordId: saved.id, routine })} type="button">Start</button></li>
                })}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

function ManyChips({ chosen, label, onToggle, options }) {
  return <fieldset className="chips"><legend>{label}</legend><div>{options.map((option) => <button aria-pressed={chosen.includes(option.value)} key={option.value} onClick={() => onToggle(option.value)} type="button">{option.label}</button>)}</div></fieldset>
}
