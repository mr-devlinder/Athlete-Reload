import { ingredients } from './ingredients'

// Common allergens, in the words a screen can show.
export const allergenLabels = {
  milk: 'Milk', egg: 'Eggs', fish: 'Fish', shellfish: 'Shellfish', treenuts: 'Tree nuts', peanuts: 'Peanuts', wheat: 'Wheat', soy: 'Soy', sesame: 'Sesame',
}

// What an ingredient can't have in it for each diet in profileOptions.
const ruledOut = {
  Vegetarian: ['meat', 'fish', 'shellfish'],
  Vegan: ['meat', 'fish', 'shellfish', 'milk', 'egg', 'honey'],
  'Dairy-free': ['milk'],
  'Gluten-free': ['gluten'],
  Halal: [],
  Kosher: ['shellfish'],
}

// Kosher also keeps meat apart from milk and fish.
const mixesForKosher = (has) => has.has('meat') && (has.has('milk') || has.has('fish'))

const fractions = { 0.25: '¼', 0.33: '⅓', 0.5: '½', 0.67: '⅔', 0.75: '¾' }

function amountText(amount) {
  const whole = Math.floor(amount)
  const part = fractions[Math.round((amount - whole) * 100) / 100] ?? ''
  return `${whole || ''}${part}`
}

const nutrientKeys = ['calories', 'protein', 'carbohydrates', 'fats', 'fiber']

// "oats 0.5, banana 1" is half a cup of oats and one banana. Nutrients, allergens and diets
// all come from that list, so they can't drift from what's in the recipe.
export function recipe(id, name, tabs, minutes, servings, list, steps) {
  const parts = list.split(', ').map((part) => {
    const [key, amount] = part.split(' ')
    if (!ingredients[key] || !(Number(amount) > 0)) throw new Error(`Unknown ingredient "${part}" in ${id}`)
    return { ...ingredients[key], amount: Number(amount) }
  })
  const has = new Set(parts.flatMap((part) => part.has))
  return {
    id,
    name,
    tabs: tabs.split(' '),
    minutes,
    servings,
    ingredients: parts.map(({ amount, many, one }) => `${amountText(amount)} ${amount > 1 ? many : one}`),
    steps,
    nutrients: Object.fromEntries(nutrientKeys.map((key, index) => [
      key,
      Math.round(parts.reduce((total, part) => total + (part.amount * part.grams * part.per100[index]) / 100, 0) / servings),
    ])),
    allergens: Object.keys(allergenLabels).filter((key) => has.has(key)).map((key) => allergenLabels[key]),
    diets: Object.keys(ruledOut).filter((diet) => !ruledOut[diet].some((key) => has.has(key)) && !(diet === 'Kosher' && mixesForKosher(has))),
    photoKey: id,
  }
}
