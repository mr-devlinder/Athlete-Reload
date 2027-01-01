import { formatHydration } from '../../../utils/units'
import { FuelingTimeline } from './FuelingTimeline'
import { nutrientFields } from './nutrientFields'
import { describeNutrient } from './servingOptions'

export function NutritionDetailsModal({ entries, hydrationMl, targets, totals, unitSystem }) {
  const mealTotals = Object.entries(entries.reduce((result, entry) => { const meal = entry.meal || 'Other'; result[meal] = (result[meal] || 0) + Number(entry.calories || 0); return result }, {})).map(([name, calories]) => ({ name, calories })).filter((item) => item.calories > 0)
  const of = (value, target, unit = '') => `${Math.round(value)}${target == null ? '' : ` of ${Math.round(target)}`}${unit}`

  return (
    <div className="meal-summary">
      <dl className="macro-row">
        <div><dt>Calories</dt><dd>{of(totals.calories, targets.calories)}</dd></div>
        <div className="carbs"><dt>Carbs</dt><dd>{of(totals.carbohydrates, targets.carbohydrates, ' g')}</dd></div>
        <div className="protein"><dt>Protein</dt><dd>{of(totals.protein, targets.protein, ' g')}</dd></div>
        <div className="fat"><dt>Fat</dt><dd>{of(totals.fats, targets.fats, ' g')}</dd></div>
        <div><dt>Water</dt><dd>{formatHydration(hydrationMl, unitSystem)}</dd></div>
      </dl>
      {mealTotals.length > 0 && <FuelingTimeline data={mealTotals} />}
      <div className="nutrient-details"><dl>{nutrientFields.map(([label, key, unit]) => <div key={key}><dt>{label}</dt><dd>{describeNutrient(entries, key, totals[key], unit)}</dd></div>)}</dl></div>
    </div>
  )
}
