// The most of each nutrient that 100 g of any real food holds, with room to spare. A number
// above it is a mistake in the food database, so it counts as not known, never as a guess.
const PER_100G = {
  calories: 900, protein: 100, carbohydrates: 100, fats: 100, fiber: 100, sugar: 100,
  saturatedFat: 100, polyunsaturatedFat: 100, monounsaturatedFat: 100, transFat: 100,
  cholesterol: 3200, sodium: 40000, potassium: 17000, calcium: 9000, iron: 130,
  vitaminA: 3000, vitaminC: 2000, vitaminD: 260, vitaminE: 200, vitaminK: 1800,
}
// Liver and its oil really are this high in vitamin A.
const LIVER_VITAMIN_A = 35000

export function dropImpossibleNutrients(food = {}) {
  const servings = Number(food.servings) > 0 ? Number(food.servings) : 1
  const weight = Number(food.servingWeight)
  // With no weight to go on, assume a large serving so a real number is never thrown out.
  const grams = (Number.isFinite(weight) && weight > 0 ? weight : 500) * servings
  const clean = { ...food }
  for (const [key, most] of Object.entries(PER_100G)) {
    if (clean[key] == null) continue
    const limit = key === 'vitaminA' && /liver/i.test(clean.name ?? '') ? LIVER_VITAMIN_A : most
    // Rounding in small servings can put a true value a little over.
    if (!Number.isFinite(Number(clean[key])) || Number(clean[key]) < 0 || Number(clean[key]) > (limit * grams) / 100 + 1) clean[key] = null
  }
  return clean
}
