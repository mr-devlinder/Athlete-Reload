import { getSourceServingOptions } from '../../../lib/foodServing'

export function parseStoredServing(food) {
  if (food.servings != null) return { servingSize: food.servingSize || '1 serving', servings: Number(food.servings) || 1 }
  const match = String(food.servingSize || '').match(/^(\d+(?:\.\d+)?)\s*x\s*(.+)$/i)
  return match ? { servingSize: match[2], servings: Number(match[1]) } : { servingSize: food.servingSize || '1 serving', servings: 1 }
}

export function getServingOptions(food) {
  return getSourceServingOptions(food).map((option) => option.label)
}

export function roundNutrient(value) { return Math.round(value * 10) / 10 }

// A total that some foods have no number for is only the least it could be.
export function describeNutrient(entries, key, total, unit) {
  const known = entries.filter((entry) => entry[key] != null).length
  if (entries.length && !known) return 'Not known'
  return `${known < entries.length ? 'At least ' : ''}${roundNutrient(Number(total) || 0)} ${unit}`
}
