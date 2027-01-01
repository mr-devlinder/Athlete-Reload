// Everything the app knows about a sport lives here: its words, its event types and what
// they can be, how long things usually last, and which parts of the body it uses.

export const GAME_KINDS = ['League', 'Non-league', 'Tournament', 'Knockout', 'Final']
const MEET_KINDS = ['Regular', 'Qualifier', 'Championship']
const TEAM_PRACTICE = ['Normal', 'Tactical', 'Conditioning', 'Scrimmage', 'Light']
const RUN_KINDS = ['Easy', 'Long', 'Tempo', 'Intervals', 'Hills']
const FIGHT_PRACTICE = ['Normal', 'Technique', 'Sparring', 'Conditioning', 'Light']

const LEGS = { legs: 1, arms: 0.5 }
const ARMS = { legs: 0.6, arms: 1 }
const WHOLE_BODY = { legs: 1, arms: 1 }

const kindsByType = {
  Practice: TEAM_PRACTICE,
  Workout: ['Skills', 'Conditioning', 'Running', 'Mobility'],
  Lift: ['Upper body', 'Lower body', 'Full body', 'Power'],
  Run: RUN_KINDS,
  Ride: ['Easy', 'Long', 'Intervals', 'Hills'],
}
const minutesByType = { Practice: 90, Workout: 60, Lift: 60, Run: 45, Ride: 75 }

// Energy is how hard the sport works you at a hard effort, in METs, from the 2024 Adult
// Compendium of Physical Activities (pacompendium.com). Rowing and swimming are in between
// its easy and racing values. Football is lower, since most of a game is between plays.
// The first type is what the sport competes in, except where nobody competes.
function sport({ competition, distance = [], energy = 7, kinds = {}, minutes = {}, opponent = false, surfaces = [], types = ['Practice', 'Workout', 'Lift'], uses = LEGS }) {
  const competitionKinds = opponent ? GAME_KINDS : MEET_KINDS
  return {
    competition,
    distance,
    energy,
    kinds: { ...kindsByType, ...(competition ? { [competition]: competitionKinds } : {}), ...kinds },
    minutes: { ...minutesByType, ...minutes },
    opponent,
    surfaces,
    types: [...(competition ? [competition] : []), ...types],
    uses,
  }
}

const field = ['Grass', 'Turf', 'Indoor']
const court = ['Indoor court', 'Outdoor court']

export const sports = {
  Baseball: sport({ energy: 5, competition: 'Game', kinds: { Practice: ['Normal', 'Batting', 'Fielding', 'Bullpen', 'Light'] }, minutes: { Game: 180, Practice: 120 }, opponent: true, surfaces: field, uses: WHOLE_BODY }),
  Basketball: sport({ energy: 8, competition: 'Game', minutes: { Game: 60 }, opponent: true, surfaces: court }),
  'Cross country': sport({ energy: 10, competition: 'Race', distance: ['Race', 'Run'], minutes: { Race: 30, Practice: 75 }, kinds: { Practice: ['Normal', 'Intervals', 'Hills', 'Long run', 'Light'] }, surfaces: ['Grass', 'Trail', 'Road', 'Track'], types: ['Practice', 'Run', 'Lift'] }),
  Cycling: sport({ energy: 10, competition: 'Race', distance: ['Race', 'Ride'], minutes: { Race: 90 }, surfaces: ['Road', 'Trail', 'Track', 'Trainer'], types: ['Ride', 'Workout', 'Lift'] }),
  Football: sport({ energy: 6, competition: 'Game', kinds: { Practice: ['Normal', 'Full contact', 'Walkthrough', 'Conditioning', 'Light'] }, minutes: { Game: 150, Practice: 120 }, opponent: true, surfaces: field, uses: WHOLE_BODY }),
  'General fitness': sport({ energy: 7, types: ['Workout', 'Run', 'Lift'], kinds: { Workout: ['Cardio', 'Class', 'Conditioning', 'Mobility'] }, distance: ['Run'], uses: WHOLE_BODY }),
  Golf: sport({ energy: 4.5, competition: 'Round', kinds: { Round: ['Casual', 'Tournament', 'Final'], Practice: ['Range', 'Short game', 'Putting', 'On course'] }, minutes: { Round: 240 }, uses: WHOLE_BODY }),
  Gymnastics: sport({ energy: 3.8, competition: 'Meet', kinds: { Practice: ['Normal', 'Routines', 'Skills', 'Conditioning', 'Light'] }, minutes: { Meet: 180, Practice: 180 }, uses: WHOLE_BODY }),
  Hockey: sport({ energy: 10, competition: 'Game', minutes: { Game: 75, Practice: 60 }, opponent: true, surfaces: ['Ice', 'Turf', 'Indoor'] }),
  Lacrosse: sport({ energy: 8, competition: 'Game', minutes: { Game: 75 }, opponent: true, surfaces: field, uses: WHOLE_BODY }),
  'Martial arts': sport({ energy: 10, competition: 'Match', kinds: { Practice: FIGHT_PRACTICE }, minutes: { Match: 20 }, opponent: true, uses: WHOLE_BODY }),
  Rowing: sport({ energy: 10, competition: 'Race', distance: ['Race'], kinds: { Practice: ['Normal', 'Long', 'Intervals', 'Technique', 'Light'] }, minutes: { Race: 20 }, surfaces: ['Water', 'Rowing machine'], uses: WHOLE_BODY }),
  Rugby: sport({ energy: 8.3, competition: 'Match', kinds: { Practice: ['Normal', 'Tactical', 'Full contact', 'Conditioning', 'Light'] }, minutes: { Match: 80 }, opponent: true, surfaces: field, uses: WHOLE_BODY }),
  Running: sport({ energy: 10, competition: 'Race', distance: ['Race', 'Run'], minutes: { Race: 60 }, surfaces: ['Road', 'Trail', 'Track', 'Grass', 'Treadmill'], types: ['Run', 'Workout', 'Lift'] }),
  Soccer: sport({ energy: 9.5, competition: 'Game', minutes: { Game: 90 }, opponent: true, surfaces: field }),
  Softball: sport({ energy: 5, competition: 'Game', kinds: { Practice: ['Normal', 'Batting', 'Fielding', 'Pitching', 'Light'] }, minutes: { Game: 105, Practice: 120 }, opponent: true, surfaces: field, uses: WHOLE_BODY }),
  Swimming: sport({ energy: 8, competition: 'Meet', kinds: { Practice: ['Normal', 'Sprints', 'Distance', 'Technique', 'Light'] }, minutes: { Meet: 120 }, surfaces: ['Pool', 'Open water'], uses: ARMS }),
  Tennis: sport({ energy: 8, competition: 'Match', kinds: { Practice: ['Normal', 'Drills', 'Match play', 'Light'] }, minutes: { Match: 100 }, opponent: true, surfaces: ['Hard court', 'Clay', 'Grass', 'Indoor'], uses: WHOLE_BODY }),
  'Track and field': sport({ energy: 6, competition: 'Meet', kinds: { Practice: ['Normal', 'Sprints', 'Hurdles', 'Distance', 'Jumps', 'Throws', 'Light'] }, minutes: { Meet: 120 }, surfaces: ['Track', 'Indoor track', 'Grass', 'Road'] }),
  Volleyball: sport({ energy: 6, competition: 'Match', opponent: true, surfaces: ['Indoor court', 'Sand', 'Outdoor court'], uses: WHOLE_BODY }),
  'Weight training': sport({ energy: 5, competition: 'Meet', minutes: { Meet: 120 }, types: ['Lift', 'Workout'], uses: WHOLE_BODY }),
  Wrestling: sport({ energy: 6, competition: 'Match', kinds: { Practice: FIGHT_PRACTICE }, minutes: { Match: 10 }, opponent: true, uses: WHOLE_BODY }),
}

const otherSport = sport({ competition: 'Game', opponent: true, surfaces: ['Indoor', 'Outdoor'], uses: WHOLE_BODY })

export const OTHER_ACTIVITY = 'Other activity'
export const sportOptions = [...Object.keys(sports), 'Other']
export const getSport = (name) => sports[name] ?? otherSport

// Everyone can also add something that isn't their sport, like a hike.
export const getEventTypes = (name) => [...getSport(name).types, OTHER_ACTIVITY]
export const getKinds = (name, type) => getSport(name).kinds[type] ?? []
export const getUsualMinutes = (name, type) => getSport(name).minutes[type] ?? 60
export const getCompetition = (name) => getSport(name).competition ?? 'Game'

const contactSports = ['Football', 'Hockey', 'Lacrosse', 'Martial arts', 'Rugby', 'Wrestling']

// One more question after a session, only where the answer changes what the app says.
export function getAfterQuestion(name, { eventSubtype, type } = {}) {
  if (name === 'Baseball' && (type === 'Game' || eventSubtype === 'Bullpen')) return { key: 'pitches', label: 'How many pitches did you throw?' }
  if (contactSports.includes(name) && type === 'Practice') return { key: 'contact', label: 'How much contact was there?', options: ['None', 'Some', 'Full'] }
  if (getSport(name).distance.includes(type) && type !== 'Race') return { key: 'actualDistance', label: 'How far did you go?', measurement: 'distance' }
  return null
}

// Lifting costs less than it feels like, and a track or swim meet is mostly waiting.
const energyByType = { Lift: 5, [OTHER_ACTIVITY]: 5, Ride: 10, Run: 10 }
export function getEnergyCost(name, type) {
  if (type === 'Meet' && getSport(name).energy > 4) return 4
  return energyByType[type] ?? getSport(name).energy
}

// The three areas each sport asks the most of, for warm-ups and routines.
const workedMuscles = {
  Baseball: ['deltoids', 'upper-back', 'hip-flexors'],
  Basketball: ['calves', 'quadriceps', 'gluteal'],
  'Cross country': ['calves', 'hip-flexors', 'hamstring'],
  Cycling: ['hip-flexors', 'quadriceps', 'upper-back'],
  Football: ['hamstring', 'adductors', 'gluteal'],
  'General fitness': ['hip-flexors', 'upper-back', 'gluteal'],
  Golf: ['upper-back', 'obliques', 'gluteal'],
  Gymnastics: ['forearm', 'deltoids', 'calves'],
  Hockey: ['adductors', 'hip-flexors', 'gluteal'],
  Lacrosse: ['deltoids', 'hip-flexors', 'hamstring'],
  'Martial arts': ['adductors', 'hip-flexors', 'upper-back'],
  Rowing: ['upper-back', 'hamstring', 'gluteal'],
  Rugby: ['hamstring', 'adductors', 'deltoids'],
  Running: ['calves', 'hip-flexors', 'hamstring'],
  Soccer: ['adductors', 'hamstring', 'hip-flexors'],
  Softball: ['deltoids', 'upper-back', 'hip-flexors'],
  Swimming: ['deltoids', 'upper-back', 'chest'],
  Tennis: ['deltoids', 'forearm', 'adductors'],
  'Track and field': ['hamstring', 'hip-flexors', 'calves'],
  Volleyball: ['deltoids', 'quadriceps', 'calves'],
  'Weight training': ['upper-back', 'gluteal', 'hip-flexors'],
  Wrestling: ['adductors', 'neck', 'hip-flexors'],
}
export const getWorkedMuscles = (name) => workedMuscles[name] ?? workedMuscles['General fitness']

// The athlete's main sport first, then any others.
export function getAthleteSports(profile) {
  return [...new Set([profile?.sport, ...(profile?.sportProfiles ?? []).map((item) => item?.sport ?? item)].filter(Boolean))]
}

// Which sport an event belongs to. Events saved before that was asked belong to the main one.
export const getEventSport = (event, profile) => (event?.activityKey in sports || event?.activityKey === 'Other' ? event.activityKey : profile?.sport ?? 'Other')

// Events used to have one of about forty names. This turns any of them into today's words.
const oldTypes = [
  [/^(rest( day)?|recovery day)$/i, (type) => ({ type })],
  [/^recovery$/i, () => ({ kind: 'Mobility', type: 'Workout' })],
  [/^bullpen$/i, () => ({ kind: 'Bullpen', type: 'Practice' })],
  [/^batting practice$/i, () => ({ kind: 'Batting', type: 'Practice' })],
  [/^walkthrough$/i, () => ({ kind: 'Walkthrough', type: 'Practice' })],
  [/^range session$/i, () => ({ kind: 'Range', type: 'Practice' })],
  [/^short game practice$/i, () => ({ kind: 'Short game', type: 'Practice' })],
  [/^easy run$/i, () => ({ kind: 'Easy', type: 'Run' })],
  [/^long run$/i, () => ({ kind: 'Long', type: 'Run' })],
  [/^tempo run$/i, () => ({ kind: 'Tempo', type: 'Run' })],
  [/^speed session$/i, () => ({ kind: 'Intervals', type: 'Run' })],
  [/^road session$/i, () => ({ type: 'Run' })],
  [/^conditioning$/i, () => ({ kind: 'Conditioning', type: 'Workout' })],
  [/^cardio$/i, () => ({ kind: 'Cardio', type: 'Workout' })],
  [/^class$/i, () => ({ kind: 'Class', type: 'Workout' })],
  [/gym|strength|lift|technique session/i, () => ({ type: 'Lift' })],
  [/individual|position work|dryland|workout/i, () => ({ type: 'Workout' })],
  [/practice|training|open-water|session/i, () => ({ type: 'Practice' })],
]

export function modernType(type, sportName) {
  const name = String(type ?? '').trim()
  if (!name || name === OTHER_ACTIVITY || getEventTypes(sportName).includes(name)) return { type: name || 'Practice' }
  if (/^(game|match|bout|competition)$/i.test(name)) return { type: getSport(sportName).opponent ? getCompetition(sportName) : name === 'Bout' ? 'Match' : name }
  return oldTypes.find(([pattern]) => pattern.test(name))?.[1](name) ?? { type: name }
}
