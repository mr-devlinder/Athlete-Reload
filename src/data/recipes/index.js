import { breakfastRecipes } from './breakfast'
import { mealRecipes } from './meals'
import { snackRecipes } from './snacks'

export { allergenLabels } from './recipe'

export const recipeTabs = ['Before', 'After', 'Breakfast', 'Meals', 'Snacks']
export const recipes = [...breakfastRecipes, ...mealRecipes, ...snackRecipes]
