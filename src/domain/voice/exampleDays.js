// Made-up moments. voice.test.js writes what the app would say for each to
// exampleDays.md, so every wording change shows up in review the way an athlete would read it.
const profile = { dateOfBirth: '2005-05-02', dietaryPreferences: [], heightCm: 178, sport: 'Soccer', weightKg: 70 }
const today = '2026-10-14' // a Wednesday
const at = (time, date = today) => new Date(`${date}T${time}:00`)

const event = (id, date, time, type, extra = {}) => ({ id, date, time, type, title: type, load: 'Medium', plannedMinutes: 90, ...extra })
const early = event('early', today, '07:00', 'Team training')
const evening = event('evening', today, '18:00', 'Team training')
const final = event('final', today, '19:00', 'Match', { eventSubtype: 'Final', opponent: 'Northside', venue: 'Home' })
const noonGame = event('noon', today, '12:00', 'Game', { opponent: 'Eastlake' })
const lift = event('lift', today, '16:30', 'Gym session', { plannedMinutes: 45 })
const lastNight = event('last', '2026-10-13', '18:30', 'Match', { opponent: 'Riverside' })
const tomorrowEarly = event('tomorrow', '2026-10-15', '07:00', 'Team training')
const saturday = event('saturday', '2026-10-17', '15:00', 'Match', { opponent: 'Lakeview' })

const done = (item, extra = {}) => ({ id: `c-${item.id}`, eventId: item.id, date: item.date, participation: 'Full', actualMinutes: item.plannedMinutes, plannedType: item.type, title: item.title, difficulty: 6, postFatigue: 2, postSoreness: 2, createdAt: new Date(at(item.time, item.date).getTime() + (item.plannedMinutes + 10) * 60_000).toISOString(), ...extra })
const hardMatch = done(lastNight, { difficulty: 9, postFatigue: 4, postSoreness: 3 })
const answers = { energy: 4, fatigue: 1, soreness: 1, stress: 1, sleep: 8, sleepQuality: 4, illnessSymptoms: 0, painMap: {} }
const checkIn = (item, extra = {}) => ({ ...answers, checkInType: 'pre_event', createdAt: at('06:00').toISOString(), date: today, eventId: item.id, ...extra })
const knee = Array.from({ length: 6 }, (_, index) => ({ bodyPart: 'Knee', side: 'left', severity: 4, date: `2026-10-${String(13 - index * 2).padStart(2, '0')}` }))

const day = (name, now, schedule, extra = {}) => ({ checkouts: [], history: [], name, now: at(now, extra.date), painReports: [], profile, schedule, ...extra })

export const exampleDays = [
  day('7 AM training, just woke up', '05:50', [early]),
  day('7 AM training, the night before', '20:30', [tomorrowEarly]),
  day('7 AM training after last night’s match', '06:10', [lastNight, early], { checkouts: [hardMatch], history: [checkIn(early, { soreness: 3 })] }),
  day('Evening training, middle of the morning', '10:00', [evening]),
  day('Evening training, short on sleep', '12:30', [evening], { history: [checkIn(evening, { sleep: 5, sleepQuality: 2 })] }),
  day('Evening training, time to eat', '15:10', [evening]),
  day('Evening training, last hour', '17:15', [evening], { history: [checkIn(evening)] }),
  day('Final tonight, feeling good', '11:00', [final], { history: [checkIn(final)] }),
  day('Final tonight, time to eat', '16:05', [final], { history: [checkIn(final, { stress: 4 })] }),
  day('Final tonight after 7 AM training', '12:00', [early, final], { checkouts: [done(early, { difficulty: 8, postFatigue: 4 })] }),
  day('Just finished a hard noon game, training tomorrow', '13:45', [noonGame, tomorrowEarly], { checkouts: [done(noonGame, { difficulty: 9, postFatigue: 5, postSoreness: 4 })] }),
  day('Noon game, breakfast time', '09:05', [noonGame], { profile: { ...profile, dietaryPreferences: ['Vegan'] } }),
  day('Light lift done, nothing else on', '17:20', [lift, saturday], { checkouts: [done(lift, { difficulty: 4, postFatigue: 1, postSoreness: 1 })] }),
  day('Stopped early with a worse knee', '19:10', [evening], { checkouts: [done(evening, { actualMinutes: 40, newPain: true, painChange: 'Slightly worse', painMap: { 'left-knee': 4 }, participation: 'Stopped early' })] }),
  day('Knee that keeps hurting before a match', '13:00', [final], { history: [checkIn(final, { painMap: { 'left-knee': 4 }, painDetails: { 'left-knee': { painTrend: 'Same' } } })], painReports: knee }),
  day('Sick before training', '14:00', [evening], { history: [checkIn(evening, { energy: 2, illnessSymptoms: 3 })] }),
  day('Barely eaten by mid-afternoon', '14:30', [final], { food: 350, history: [checkIn(final)] }),
  day('Day off after a match, game on Saturday', '10:00', [lastNight, saturday], { checkouts: [hardMatch] }),
  day('Day off with nothing coming up', '10:00', []),
  day('Canceled 7 AM practice because of being sick', '08:00', [{ ...early, canceledAt: at('06:20').toISOString(), cancelReason: 'sick' }, saturday]),
  day('Canceled morning practice hurt, final still on', '10:00', [{ ...early, canceledAt: at('06:20').toISOString(), cancelReason: 'hurt' }, final]),
  day('Allergies on file, lift this afternoon', '15:45', [lift], { profile: { ...profile, allergies: ['Peanuts'] } }),
]
