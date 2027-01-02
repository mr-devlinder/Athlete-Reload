import { describe, expect, it } from 'vitest'
import { dietFilters, filterRecipes, getDefaultRecipeFilters, getPickMoment, pickGoodPicks, recipes, recipeTabs } from '.'

const ids = (list) => list.map((recipe) => recipe.id)
const at = (time) => new Date(`2026-10-14T${time}:00`)
const game = { id: 'game', date: '2026-10-14', time: '14:00', type: 'Game', load: 'High', plannedMinutes: 90 }
const meatWords = /chicken|turkey|beef|salmon|tuna|\bcod\b|shrimp|pork|bacon/i

describe('recipes', () => {
  it('are complete, with unique ids', () => {
    expect(recipes.length).toBeGreaterThanOrEqual(60)
    expect(new Set(ids(recipes)).size).toBe(recipes.length)
    for (const recipe of recipes) {
      expect(recipe.tabs.every((tab) => recipeTabs.includes(tab)), recipe.id).toBe(true)
      expect(recipe.ingredients.length && recipe.steps.length && recipe.minutes && recipe.servings, recipe.id).toBeTruthy()
      expect(recipe.nutrients.calories, recipe.id).toBeGreaterThan(80)
      expect(recipe.nutrients.calories, recipe.id).toBeLessThan(900)
    }
  })

  it('give every diet at least three recipes in every tab', () => {
    for (const diet of dietFilters) {
      for (const tab of recipeTabs) expect(filterRecipes({ diets: [diet], tab }).length, `${diet} ${tab}`).toBeGreaterThanOrEqual(3)
    }
  })

  it('never keep meat with milk for kosher', () => {
    for (const recipe of filterRecipes({ diets: ['Kosher'] })) {
      const text = recipe.ingredients.join(' ')
      expect(/halal or kosher/.test(text) && recipe.allergens.includes('Milk'), recipe.id).toBe(false)
    }
  })
})

describe('filters', () => {
  it('start from the profile and ignore "No preference"', () => {
    expect(getDefaultRecipeFilters({ dietaryPreferences: ['No preference'] })).toEqual({ allergies: [], diets: [] })
    expect(getDefaultRecipeFilters({ dietaryPreferences: ['Vegan'], allergies: ['Peanuts'] })).toEqual({ allergies: ['Peanuts'], diets: ['Vegan'] })
  })

  it('never give a vegan meat, and can be turned off', () => {
    const profile = { dietaryPreferences: ['Vegan'] }
    const shown = [
      ...filterRecipes(getDefaultRecipeFilters(profile)),
      ...recipeTabs.flatMap((tab) => ['09:00', '11:00', '13:30', '15:45', '21:00'].flatMap((time) => pickGoodPicks(tab, { lastEvent: game, nextEvent: game, now: at(time), profile }))),
    ]
    for (const recipe of shown) expect(recipe.ingredients.join(' '), recipe.id).not.toMatch(meatWords)
    expect(filterRecipes({ diets: [] })).toHaveLength(recipes.length)
  })

  it('hide allergens, including words the athlete typed', () => {
    const safe = (allergy) => filterRecipes(getDefaultRecipeFilters({ allergies: [allergy] }))
    expect(safe('Peanuts').some((recipe) => recipe.allergens.includes('Peanuts'))).toBe(false)
    expect(safe('nuts').some((recipe) => recipe.allergens.includes('Tree nuts') || recipe.allergens.includes('Peanuts'))).toBe(false)
    expect(safe('gluten').every((recipe) => recipe.diets.includes('Gluten-free'))).toBe(true)
    expect(safe('bananas').some((recipe) => recipe.ingredients.join(' ').includes('banana'))).toBe(false)
    expect(safe('None')).toHaveLength(recipes.length)
  })
})

describe('good picks', () => {
  const before = { nextEvent: game, now: at('11:00') }
  const after = { lastEvent: game, now: at('15:45') }

  it('know the moment', () => {
    expect(getPickMoment(before).moment).toBe('before')
    expect(getPickMoment(after).moment).toBe('after')
    expect(getPickMoment({ nextEvent: game, now: at('13:15') }).moment).toBe('lastHour')
    expect(getPickMoment({ nextEvent: game, now: at('07:00') }).moment).toBe('anytime')
    expect(getPickMoment({ nextEvent: { ...game, canceledAt: '2026-10-14T08:00:00Z' }, now: at('11:00') }).moment).toBe('anytime')
  })

  it('differ three hours before a game and right after it', () => {
    for (const tab of recipeTabs) {
      expect(pickGoodPicks(tab, before)).toHaveLength(3)
      expect(ids(pickGoodPicks(tab, before)), tab).not.toEqual(ids(pickGoodPicks(tab, after)))
    }
  })

  it('move past what was already logged today', () => {
    const [first] = pickGoodPicks('Meals', before)
    const logged = [{ name: first.name, meal: 'Lunch', loggedAt: at('10:00').toISOString(), ...first.nutrients }]
    expect(ids(pickGoodPicks('Meals', { ...before, loggedEntries: logged }))).not.toContain(first.id)
  })
})
