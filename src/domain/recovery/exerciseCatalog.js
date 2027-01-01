// The exercises the app can use. Each one is written by hand in data/exercises; what's
// worked out here is only how to sort and time them.
import { calves, glutes, groin, hamstrings, hips, quadriceps } from '../../data/exercises/lowerBody'
import { core, neck, shoulders, upperBack, wrists } from '../../data/exercises/upperBody'
import { balance, fullBody, warmUp } from '../../data/exercises/wholeBody'

export const EXERCISE_CATALOG_VERSION = 'exercises-4'

const equipmentIds = { band: 'resistance_band', bench: 'bench_or_chair' }
// Saved routines use these ids, so they don't change when a name does.
const keptIds = { '90/90 Hip Switch': 'hip_90_90_switch', '90/90 Hip Hold': 'hip_90_90_hold' }

// Where pain means leaving an exercise out: the muscles it works, and what it leans on.
const painByMuscle = {
  abs: ['back'], adductors: ['hip'], biceps: ['arm'], calves: ['calf', 'ankle'], chest: ['chest', 'shoulder'], deltoids: ['shoulder'], feet: ['foot', 'ankle'], forearm: ['hand', 'arm'],
  gluteal: ['hip'], hamstring: ['hamstring'], 'hip-flexors': ['hip'], 'lower-back': ['back'], neck: ['neck'], obliques: ['back'], quadriceps: ['quad', 'knee'], tibialis: ['ankle', 'calf'],
  trapezius: ['neck'], triceps: ['arm', 'shoulder'], 'upper-back': ['back', 'shoulder'],
}
const painByPosition = [
  [/kneel|hands and knees|knees on|on your .* knee|child.s pose/i, ['knee']],
  [/plank|hands and knees|downward dog|hands on the floor|hand on the floor/i, ['hand', 'shoulder']],
  [/squat|lunge|nordic|couch|pigeon|90\/90|shin box|frog|snap down|skater/i, ['knee', 'ankle', 'hip']],
  [/\bjump|\bhop|\brun\b|\bjog\b|skip|bounce|quick steps/i, ['knee', 'ankle', 'calf', 'foot']],
]

const strengthNames = /bridge|donkey|abduction|clamshell|band |walk$|thrust|step-up|copenhagen|raise|nordic|squat$|split squat|lunge$|dead bug|bird dog|plank$|plank from|shoulder tap|hollow|crunch|curl-up|pallof|push-up|y-t-w|pull-apart|face pull|row$|chin tuck|retraction|short-foot|toe yoga|hydrant|rdl|three-way/i
const hardNames = /reverse nordic|copenhagen|cossack|hollow|hip airplane|squat jump|single-leg glute|single-leg calf|couch/i

// Names that sound like something else.
const knownKinds = { 'Active Straight-Leg Raise': 'mobility', 'Band Lat Stretch': 'stretch', 'Downward Dog to Plank': 'mobility', 'Supported Deep Squat': 'stretch' }

export const exercises = [
  ...read(hips, 'Hips'), ...read(hamstrings, 'Hamstrings'), ...read(quadriceps, 'Quads'), ...read(calves, 'Calves and ankles'), ...read(glutes, 'Glutes'), ...read(groin, 'Groin'),
  ...read(core, 'Core'), ...read(upperBack, 'Upper back'), ...read(shoulders, 'Shoulders'), ...read(neck, 'Neck'), ...read(wrists, 'Wrists'),
  ...read(fullBody, 'Whole body'), ...read(warmUp, 'Warm-up'), ...read(balance, 'Balance'),
]

const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]))
export const getExerciseById = (id) => byId.get(String(id ?? '')) ?? null

// Every set on every side, and the rest between sets. Not the time to get into position.
export function exerciseSeconds({ eachSide, reps, rest = 0, seconds, secondsPerRep, sets = 1 }) {
  return sets * (eachSide ? 2 : 1) * (seconds ?? reps * secondsPerRep) + (sets - 1) * rest
}

function read(text, area) {
  return text.trim().split('\n').map((line) => {
    const [name, amount, muscles, steps, feel, mistake, easier, harder, equipment] = line.split(' | ')
    const [, number, unit, each] = amount.match(/^(\d+)(s|x)( each)?$/)
    const everything = `${name} ${steps}`
    const kind = kindOf(name, area, unit)
    return {
      area,
      eachSide: Boolean(each),
      easier,
      equipment: equipmentIds[equipment] ?? null,
      feel,
      harder,
      id: keptIds[name] ?? name.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
      isHard: hardNames.test(name),
      kind,
      mistake,
      muscles: muscles.split(', '),
      name,
      painAreas: [...new Set([...muscles.split(', ').flatMap((muscle) => painByMuscle[muscle]), ...painByPosition.flatMap(([pattern, areas]) => (pattern.test(everything) ? areas : []))])],
      position: /\blie\b|on your (back|stomach|side)/i.test(steps) ? 3 : /\bsit\b|hands and knees|\bkneel/i.test(steps.split(' > ')[0]) ? 2 : /plank/i.test(name) ? 2 : 1,
      reps: unit === 'x' ? Number(number) : null,
      seconds: unit === 's' ? Number(number) : null,
      secondsPerRep: unit === 'x' ? secondsPerRep(name, kind) : null,
      steps: steps.split(' > '),
      // Written for the side you feel it on. The other side swaps the words.
      writtenSide: (`${feel} ${steps}`.match(/\b(left|right)\b/i)?.[1] ?? 'left').toLowerCase(),
    }
  })
}

function kindOf(name, area, unit) {
  if (knownKinds[name]) return knownKinds[name]
  if (area === 'Warm-up') return 'warmup'
  if (strengthNames.test(name) || /split squat hold/i.test(name)) return 'strength'
  if (area === 'Balance' || /balance|airplane/i.test(name)) return 'balance'
  return unit === 's' ? 'stretch' : 'mobility'
}

// Running on the spot is quick; most other reps are slow.
function secondsPerRep(name, kind) {
  if (kind === 'warmup' && /high knees|butt kicks|pogo|quick feet|jacks|skip/i.test(name)) return 1
  if (/CAR$|curl-up|y-t-w|three-way|world/i.test(name)) return 8
  return /rotation|book|needle|inchworm|switch|nordic|downward|cobra/i.test(name) ? 5 : 4
}
