import { expect, it } from 'vitest'
import { fluidOuncesToMilliliters } from '../../utils/units'
import { changeWaterLog } from './waterLog'

it('keeps untimed totals, other records and the original times when correcting drinks', () => {
  const cards = { nap: { minutes: 30 } }
  const first = changeWaterLog({ hydrationMl: 100, mealTiming: { cards } }, 250, '2026-12-30T10:00:00Z')
  const second = changeWaterLog(first, 500, '2026-12-30T12:00:00Z')
  expect(second.hydrationMl).toBe(850)
  expect(second.mealTiming.waterEntries).toHaveLength(2)
  expect(changeWaterLog(second, -550)).toEqual({ hydrationMl: 300, mealTiming: { cards, waterEntries: [{ amountMl: 200, loggedAt: '2026-12-30T10:00:00Z' }] } })
  expect(changeWaterLog(second, -900)).toEqual({ hydrationMl: 0, mealTiming: { cards, waterEntries: [] } })
})

it('leaves nothing behind when every ounce is removed', () => {
  let day = changeWaterLog({ hydrationMl: 0 }, fluidOuncesToMilliliters(16))
  for (let ounce = 0; ounce < 16; ounce += 1) day = changeWaterLog(day, -fluidOuncesToMilliliters(1))
  expect(day).toEqual({ hydrationMl: 0, mealTiming: { waterEntries: [] } })
})
