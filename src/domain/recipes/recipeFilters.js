import { allergenLabels, recipes as allRecipes } from '../../data/recipes'
import { dietaryOptions } from '../../data/profileOptions'

export const dietFilters = dietaryOptions.filter((option) => option !== 'No preference')

// What an athlete might type, and the allergens it stands for.
const allergyWords = [
  [/dairy|milk|lactose|casein|whey/, ['milk']],
  [/\beggs?\b/, ['egg']],
  [/shellfish|crustacean|shrimp|prawn/, ['shellfish']],
  [/\bfish\b|salmon|tuna|\bcod\b|seafood/, ['fish']],
  [/seafood/, ['shellfish']],
  [/peanut|groundnut/, ['peanuts']],
  [/tree ?nut|almond|cashew|walnut|pecan|pistachio|hazelnut/, ['treenuts']],
  [/\bnuts?\b/, ['treenuts', 'peanuts']],
  [/wheat|gluten|c(o)?eliac/, ['wheat']],
  [/\bsoya?\b/, ['soy']],
  [/sesame|tahini/, ['sesame']],
]

// The filters a profile starts with. Each can be turned off by leaving it out.
export function getDefaultRecipeFilters(profile) {
  return {
    allergies: [profile?.allergies, profile?.foodAllergies].flat().filter(Boolean).flatMap((text) => String(text).split(/[,;]|\band\b/)).map((text) => text.trim()).filter(Boolean),
    diets: (profile?.dietaryPreferences ?? []).filter((diet) => dietFilters.includes(diet)),
  }
}

export function hasAllergen(recipe, allergy) {
  const typed = String(allergy ?? '').trim().toLowerCase()
  if (!typed || /^(none|no|n\/a)$/.test(typed)) return false
  const known = allergyWords.filter(([pattern]) => pattern.test(typed)).flatMap(([, keys]) => keys)
  if (known.some((key) => recipe.allergens.includes(allergenLabels[key]))) return true
  // Gluten is more than wheat, so anything that isn't gluten-free goes too.
  if (/gluten|c(o)?eliac/.test(typed) && !recipe.diets.includes('Gluten-free')) return true
  // Anything else, like "banana", is looked for in the ingredients.
  const word = typed.replace(/(es|s)$/, '')
  return !known.length && recipe.ingredients.some((line) => line.toLowerCase().includes(word))
}

export function filterRecipes({ allergies = [], diets = [], recipes = allRecipes, tab } = {}) {
  const wanted = diets.filter((diet) => dietFilters.includes(diet))
  return recipes.filter((recipe) => (!tab || recipe.tabs.includes(tab))
    && wanted.every((diet) => recipe.diets.includes(diet))
    && !allergies.some((allergy) => hasAllergen(recipe, allergy)))
}
