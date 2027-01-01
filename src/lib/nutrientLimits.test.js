import { expect, it } from 'vitest'
import { dropImpossibleNutrients } from '../../supabase/functions/_shared/nutrientLimits'

it('drops the numbers no food could have and keeps the rest', () => {
  const cereal = dropImpossibleNutrients({ name: 'Cereal', calories: 210, servingWeight: 56, servings: 1, vitaminA: 149999.9, vitaminC: 15 })
  expect(cereal).toMatchObject({ calories: 210, vitaminA: null, vitaminC: 15 })
  expect(dropImpossibleNutrients({ name: 'Fruit snacks', servingWeight: 22.7, servings: 2, vitaminA: 5516 }).vitaminA).toBeNull()
  expect(dropImpossibleNutrients({ name: 'Beef liver', servingWeight: 100, vitaminA: 9400 }).vitaminA).toBe(9400)
  expect(dropImpossibleNutrients({ name: 'Carrots', servingWeight: 100, vitaminA: 835 }).vitaminA).toBe(835)
})
