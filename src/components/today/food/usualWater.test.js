import { expect, it } from 'vitest'
import { usualWaterAmount } from './usualWater'

const day = (...amounts) => ({ mealTiming: { waterEntries: amounts.map((amountMl) => ({ amountMl })) } })

it('offers the amount they add most, ignoring top-ups', () => {
  expect(usualWaterAmount([])).toBe(16)
  expect(usualWaterAmount([day(236.588, 236.588, 473.176, 29.57, 29.57, 29.57)])).toBe(8)
  expect(usualWaterAmount([day(750)], 'metric')).toBe(750)
})
