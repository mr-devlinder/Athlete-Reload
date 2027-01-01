import { getNutritionTotals } from '../../../lib/nutrition'
import { AppIcon } from '../../ui/AppIcon'
import { BookmarkButton } from './BookmarkButton'
import { nutrientFields } from './nutrientFields'
import { describeNutrient, parseStoredServing, roundNutrient } from './servingOptions'
import { useSavedFoods } from './useSavedFoods'

export function MealDetailModal({ date, entries, meal, onDateChange, onDelete, onEdit }) {
  const mealEntries = entries.filter((entry) => entry.meal === meal)
  const totals = getNutritionTotals(mealEntries)
  const { error, isSaved, toggleSaved } = useSavedFoods()

  return (
    <div className="meal-detail">
      <label className="serving-field">Day<input onChange={(event) => onDateChange(event.target.value)} type="date" value={date} /></label>
      <dl className="macro-row">
        <div><dt>Calories</dt><dd>{Math.round(totals.calories)}</dd></div>
        <div className="carbs"><dt>Carbs</dt><dd>{roundNutrient(totals.carbohydrates)} g</dd></div>
        <div className="protein"><dt>Protein</dt><dd>{roundNutrient(totals.protein)} g</dd></div>
        <div className="fat"><dt>Fat</dt><dd>{roundNutrient(totals.fats)} g</dd></div>
      </dl>
      {error && <p className="form-message" role="alert">{error}</p>}
      {mealEntries.length === 0 ? <p className="empty-note">No foods logged for this meal.</p> : <ul className="food-results">
        {mealEntries.map((entry) => {
          const serving = parseStoredServing(entry)
          return (
            <li key={entry.id}>
              <button className="food-result-main" onClick={() => onEdit(entry)} type="button">
                <strong>{entry.name}</strong>
                <small>{serving.servingSize} · {serving.servings} serving{serving.servings === 1 ? '' : 's'}</small>
                <span><b>{entry.calories} kcal</b> C {entry.carbohydrates} g · P {entry.protein} g · F {entry.fats} g</span>
              </button>
              <BookmarkButton food={entry} isSaved={isSaved(entry)} onToggle={toggleSaved} />
              <button aria-label={`Delete ${entry.name}`} className="icon-button" onClick={() => onDelete(entry.id)} type="button"><AppIcon name="close" size={20} /></button>
            </li>
          )
        })}
      </ul>}
      {mealEntries.length > 0 && <details className="nutrient-details">
        <summary>All nutrients</summary>
        <dl>{nutrientFields.map(([label, key, unit]) => <div key={key}><dt>{label}</dt><dd>{describeNutrient(mealEntries, key, totals[key], unit)}</dd></div>)}</dl>
      </details>}
    </div>
  )
}
