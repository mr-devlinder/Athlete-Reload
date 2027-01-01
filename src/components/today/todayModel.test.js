import { describe, expect, it } from 'vitest'
import { getEventChain } from '../../app/helpers/chain'
import { getTimedCards } from '../../domain/timedCards'
import { getHeadline } from './todayModel'

const today = '2026-10-14' // a Wednesday
const at = (time, date = today) => new Date(`${date}T${time}:00`)
const profile = { dateOfBirth: '2005-05-02', heightCm: 178, sport: 'Soccer', weightKg: 70 }
const event = (id, time, type, extra = {}) => ({ id, activityKey: 'Soccer', date: today, time, type, load: 'Medium', plannedMinutes: 90, ...extra })
const early = event('early', '07:00', 'Practice')
const final = event('final', '19:00', 'Game', { eventSubtype: 'Final', opponent: 'Northside', venue: 'Home' })
const evening = event('evening', '18:00', 'Practice')
const saturday = event('saturday', '15:00', 'Game', { date: '2026-10-17', opponent: 'Lakeview' })
const tomorrowGame = event('tomorrow', '15:00', 'Game', { date: '2026-10-15', opponent: 'Lakeview' })
const checkout = (item, extra = {}) => ({ id: `out-${item.id}`, eventId: item.id, date: item.date, actualMinutes: 90, difficulty: 8, postFatigue: 4, postSoreness: 3, participation: 'Full', createdAt: at('08:40').toISOString(), ...extra })
const food = (meal, time) => ({ id: `${meal}-${time}`, calories: 600, loggedAt: at(time).toISOString(), meal })

function day(time, schedule, { checkouts = [], history = [], meals = [], routines = [] } = {}) {
  const now = at(time)
  const chain = getEventChain({ athleteProfile: profile, checkouts, dailyWellness: { date: today, nutritionEntries: meals, mealTiming: {} }, history, painReports: [], schedule, todayIso: today }, now)
  const headline = getHeadline({ chain, checkouts, history, now, schedule })
  return { headline, ...getTimedCards({ athleteProfile: profile, checkouts, meals, now, plan: headline.plan, routines, schedule }) }
}
// An event's name is on the top card and on its own row. Everything else is said once.
const words = ({ current, headline, later }) => [headline.title, headline.why, headline.todo, headline.note, ...[current, ...later].flatMap((row) => [!row.event && row.title, row.detail])].filter(Boolean)

describe('Today is one plan', () => {
  const days = {
    'an early practice and a final': day('05:50', [early, final]),
    'after the early practice': day('12:00', [early, final], { checkouts: [checkout(early)] }),
    'an evening practice': day('09:30', [evening]),
    'a day off before a game': day('10:00', [tomorrowGame]),
    'a day off': day('10:00', [saturday]),
  }

  it.each(Object.entries(days))('says nothing twice: %s', (name, view) => {
    const said = words(view)
    expect(new Set(said).size).toBe(said.length)
    const sentences = said.flatMap((line) => line.split(/(?<=[.!?])\s+/))
    expect(new Set(sentences).size).toBe(sentences.length)
  })

  it('lists each event once, in time order', () => {
    const { later } = days['an early practice and a final']
    expect(later.filter((row) => row.event).map((row) => row.event.id)).toEqual(['early', 'final'])
    expect(later.map((row) => row.at)).toEqual(later.map((row) => row.at).toSorted((first, second) => first - second))
  })

  it('looks different for an early practice, a final and an empty day', () => {
    const titles = [day('05:50', [early]), day('16:10', [final]), day('10:00', [])].map(({ current, headline }) => `${headline.title} / ${current.title}`)
    expect(new Set(titles).size).toBe(3)
    expect(titles[2]).toMatch(/^Day off/)
  })
})

describe('the card for right now', () => {
  it('has the button for what it says', () => {
    expect(day('15:30', [evening]).current.action).toEqual({ meal: 'Lunch', type: 'log' })
    expect(day('19:45', [evening]).current.action).toEqual({ eventId: 'evening', type: 'checkout' })
    expect(day('05:50', [early]).current.action).toEqual({ meal: 'Snack', type: 'log' })
  })

  it('moves on once the meal is logged, even when it was logged late', () => {
    expect(day('15:30', [evening]).current.title).toBe('Eat before practice')
    const fed = day('15:40', [evening], { meals: [food('Lunch', '15:10')] }).current
    expect(fed.title).toBe('You’ve eaten for practice')
    expect(fed.detail).toContain('3:10 PM')
    expect(day('15:40', [evening], { meals: [food('Breakfast', '08:00')] }).current.title).toBe('Eat before practice')
  })

  it('stops asking for food after a session once some is logged', () => {
    const before = day('08:50', [early], { checkouts: [checkout(early)] }).current
    const after = day('08:55', [early], { checkouts: [checkout(early)], meals: [food('Breakfast', '08:45')] }).current
    expect(before.detail).toMatch(/^Eat in the next hour/)
    expect(after.detail).not.toMatch(/Eat in the next hour/)
  })
})

describe('the top card', () => {
  it('stays on a session while it is on, then moves to the next one', () => {
    expect(day('07:30', [early, final]).headline.event.id).toBe('early')
    expect(day('09:00', [early, final]).headline.event.id).toBe('final')
    expect(day('19:45', [evening]).headline.event.id).toBe('evening')
  })

  it('turns to tomorrow in the evening of a day off', () => {
    expect(day('10:00', [tomorrowGame]).headline).toMatchObject({ event: null, note: 'Next is your game vs Lakeview tomorrow at 3 PM.', title: 'Day off' })
    expect(day('18:30', [tomorrowGame]).headline.event.id).toBe('tomorrow')
  })
})

describe('earlier today', () => {
  it('holds what was done and eaten, and what still needs checking out', () => {
    const { earlier } = day('13:00', [early, final], { meals: [food('Breakfast', '08:50')], routines: [{ completedAt: at('11:00').toISOString(), details: { routineSnapshot: { title: 'Hips and hamstrings' } }, id: 'r' }] })
    expect(earlier.map((row) => row.title)).toEqual(['Practice', 'Breakfast', 'Hips and hamstrings'])
    expect(earlier[0]).toMatchObject({ action: { eventId: 'early', type: 'checkout' } })
    expect(earlier[1].detail).toBe('600 kcal')
  })
})

describe('a day off', () => {
  it('is a real plan, shaped by yesterday and what comes next', () => {
    const yesterday = { ...early, date: '2026-10-13', id: 'yesterday', time: '18:00' }
    const worn = day('10:00', [yesterday, tomorrowGame], { checkouts: [checkout(yesterday)] })
    expect(worn.current.detail).toContain('Last night’s practice')
    expect(worn.later.some((row) => /420–560 g of carbs/.test(row.detail))).toBe(true)
    expect(day('10:00', [saturday]).later.some((row) => row.action?.type === 'routine')).toBe(true)
  })
})

describe('food on the list', () => {
  it('has a meal after every session still to come', () => {
    expect(day('05:50', [early]).later.map((row) => row.title)).toContain('Eat breakfast after practice')
    expect(day('10:00', [evening]).later.map((row) => row.title)).toContain('Eat dinner after practice')
  })

  it('never says there is nothing to do when food is behind', () => {
    const behind = day('14:30', [final], { history: [{ date: today, eventId: 'final', energy: 4, sleep: 8, createdAt: at('08:00').toISOString(), painMap: {} }], meals: [{ calories: 300, id: 'x', loggedAt: at('08:30').toISOString(), meal: 'Breakfast' }] }).current
    expect(behind.title).toBe('Have something now')
    expect(behind.action).toEqual({ meal: 'Snack', type: 'log' })
  })

  it('keeps to the athlete’s diet and allergies on a day off too', () => {
    const yesterday = { ...early, date: '2026-10-13', id: 'yesterday', time: '18:00' }
    const say = (extra) => getTimedCards({ athleteProfile: { ...profile, ...extra }, checkouts: [checkout(yesterday)], now: at('10:00'), schedule: [yesterday] }).current.detail
    expect(say({ dietaryPreferences: ['Vegan'] })).not.toMatch(/egg/)
    expect(say({ allergies: ['Peanuts'] })).toContain('safe for your allergies')
  })
})

describe('checking in', () => {
  const answered = { createdAt: at('07:00').toISOString(), date: today, energy: 4, eventId: 'evening', painMap: {}, sleep: 8 }

  it('is open all day for anything today that hasn’t started', () => {
    expect(day('07:05', [evening]).headline.action).toBe('check-in')
    expect(day('18:05', [evening]).headline.action).toBe(null)
    expect(day('10:00', [saturday]).headline.action).toBe(null)
  })

  it('can be updated until it starts, since a morning answer gets old', () => expect(day('15:00', [evening], { history: [answered] }).headline.action).toBe('update'))
})
