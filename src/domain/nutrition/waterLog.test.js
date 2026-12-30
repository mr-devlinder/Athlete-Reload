import { expect, it } from 'vitest'
import { changeWaterLog } from './waterLog'

it('keeps untimed totals, nap records and the original times when correcting drinks', () => {
  const cards = { nap: { minutes: 30 } }
  const first = changeWaterLog({ hydrationMl: 100, mealTiming: { cards } }, 250, '2026-12-30T10:00:00Z')
  const second = changeWaterLog(first, 500, '2026-12-30T12:00:00Z')
  expect(second.hydrationMl).toBe(850)
  expect(second.mealTiming.waterEntries).toHaveLength(2)
  expect(changeWaterLog(second, -550)).toEqual({ hydrationMl: 300, mealTiming: { cards, waterEntries: [{ amountMl: 200, loggedAt: '2026-12-30T10:00:00Z' }] } })
  expect(changeWaterLog(second, -900)).toEqual({ hydrationMl: 0, mealTiming: { cards, waterEntries: [] } })
})
