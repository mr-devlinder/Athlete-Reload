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
