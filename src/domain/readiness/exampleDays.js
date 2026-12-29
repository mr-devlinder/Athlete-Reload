// Made-up days used to judge the score by eye. `expect` is the words the athlete should see.
const today = '2026-03-14'
const good = { energy: 4, fatigue: 1, soreness: 1, stress: 1, sleep: 8, sleepQuality: 4, illnessSymptoms: 0, painMap: {} }
const match = { date: today, time: '17:00', type: 'Game', title: 'Match', load: 'High' }
const practice = { date: today, time: '18:00', type: 'Team practice', title: 'Club practice', load: 'Medium' }
const ride = { date: today, time: '18:00', type: 'Recovery', title: 'Easy bike ride', load: 'Low' }
const lift = { date: today, time: '17:00', type: 'Gym session', title: 'Upper body lift', load: 'Medium' }

const food = (calories, hour = 12) => [{ calories, loggedAt: new Date(`${today}T${String(hour).padStart(2, '0')}:00:00`).toISOString() }]
const fed = { entries: food(2000), hydrationMl: 2200, calorieTarget: 2800, waterTargetMl: 2800 }
const session = (date, eventTime, actualMinutes, difficulty, plannedType = 'Team practice') => ({ date, eventTime, actualMinutes, difficulty, plannedType, eventId: `${date}-${eventTime}` })
const yesterday = session('2026-03-13', '18:00', 60, 6)
const morningMatch = session(today, '09:30', 90, 8, 'Game')
const knee = (days, side = 'left') => Array.from({ length: days }, (_, index) => ({ bodyPart: 'Knee', side, severity: 3, date: `2026-03-${String(13 - Math.floor(index * 1.4)).padStart(2, '0')}` }))

function day(name, event, checkIn = {}, extra = {}) {
  const now = new Date(`${today}T${extra.time ?? '12:00'}:00`)
  return { name, expect: extra.expect, input: { event, now, checkIn: { ...good, ...checkIn }, checkouts: extra.checkouts ?? [yesterday], nutrition: extra.nutrition ?? fed, painReports: extra.painReports ?? [], naps: extra.naps ?? [] } }
}

const hardDay = { energy: 3, fatigue: 2, soreness: 3 }
const roughMorning = { energy: 2, fatigue: 4, stress: 3, sleep: 5, sleepQuality: 2, painMap: { head: 4 } }
const sore = { 'left-knee': 3 }

export const exampleDays = [
  day('Everything normal, match', match, {}, { expect: 'Ready' }),
  day('6 hours of sleep, everything else good, match', match, { sleep: 6, sleepQuality: 3 }, { expect: 'Ready' }),
  day('Short sleep, bad food, headache, match in 5 hours', match, roughMorning, { expect: 'Not that ready', nutrition: { ...fed, entries: food(300), hydrationMl: 300 } }),
  day('Hard match 7 hours ago, club practice next', practice, hardDay, { expect: 'Mostly ready', checkouts: [morningMatch], nutrition: { ...fed, entries: food(800, 8) }, time: '16:00' }),
  day('Same, but ate properly and napped', practice, hardDay, { expect: 'Mostly ready', checkouts: [morningMatch], nutrition: { ...fed, entries: food(2400, 13) }, time: '16:00', naps: [{ minutes: 40, endedAt: `${today}T15:00:00` }] }),
  day('Same tired body, easy bike ride', ride, hardDay, { expect: 'Mostly ready', checkouts: [morningMatch], time: '16:00' }),
  day('Sore knee for 9 of 14 days, match', match, { painMap: sore }, { expect: 'Ready', painReports: knee(9) }),
  day('Same knee, upper body lift', lift, { painMap: sore }, { expect: 'Ready', painReports: knee(9) }),
  day('Knee that now limits movement, match', match, { painMap: { 'left-knee': 6 }, painDetails: { 'left-knee': { movementEffect: 'Limits how I move', painTrend: 'Worsening' } } }, { expect: 'Mostly ready', painReports: knee(9) }),
  day('Nothing answered', match, { energy: null, fatigue: null, soreness: null, stress: null, sleep: null, sleepQuality: null, illnessSymptoms: null }, { expect: 'Ready', checkouts: [], nutrition: {} }),
  day('A bit sick, practice', practice, { illnessSymptoms: 2, energy: 3 }, { expect: 'Mostly ready' }),
  day('Properly sick, match', match, { illnessSymptoms: 5, energy: 1, fatigue: 4 }, { expect: 'Not quite there' }),
  day('4 hours of sleep, otherwise fine, practice', practice, { sleep: 4, sleepQuality: 2 }, { expect: 'Mostly ready' }),
  day('4 hours of sleep and drained, match', match, { sleep: 4, sleepQuality: 1, energy: 1, fatigue: 4 }, { expect: 'Not quite there' }),
  day('Very stressed, otherwise fine', practice, { stress: 5 }, { expect: 'Ready' }),
  day('Sore all over after leg day, practice', practice, { soreness: 4, legHeaviness: 4 }, { expect: 'Mostly ready', checkouts: [session('2026-03-13', '18:00', 90, 8)] }),
  day('Three hard days in a row, match', match, { energy: 3, fatigue: 3, soreness: 3 }, { expect: 'Not quite there', checkouts: [session('2026-03-11', '18:00', 90, 8), session('2026-03-12', '18:00', 90, 8), session('2026-03-13', '18:00', 90, 8)] }),
  day('Fresh after two days off, match', match, { energy: 5, fatigue: 0, soreness: 0 }, { expect: 'Ready', checkouts: [] }),
  day('Barely eaten by mid-afternoon, otherwise fine', practice, {}, { expect: 'Ready', time: '15:00', nutrition: { ...fed, entries: food(300, 8), hydrationMl: 250 } }),
  day('Skipped food log, otherwise fine', practice, {}, { expect: 'Ready', nutrition: {} }),
  day('Head knock', match, { painMap: { head: 4 }, painDetails: { head: { injuryType: 'Concussion concern' } } }, { expect: 'Get help now' }),
  day('Chest pain', practice, { painMap: { chest: 3 } }, { expect: 'Get help now' }),
]
