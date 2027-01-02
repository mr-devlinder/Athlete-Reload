import { useState } from 'react'
import { scaleFoodForServing } from '../../../lib/foodServing'
import { BookmarkButton } from './BookmarkButton'
import { nutrientFields } from './nutrientFields'
import { describeNutrient, getServingOptions, parseStoredServing } from './servingOptions'
import { useSavedFoods } from './useSavedFoods'

export function ServingModal({ eatenAt, food, isEditing = false, meal, onEatenAt, onSave }) {
  const existingServing = parseStoredServing(food)
  const options = getServingOptions(food)
  const [servingSize, setServingSize] = useState(options.includes(existingServing.servingSize) ? existingServing.servingSize : options[0])
  const [servings, setServings] = useState(existingServing.servings)
  const { error, isSaved, toggleSaved } = useSavedFoods()
  const scaledFood = {
    ...scaleFoodForServing(food, servingSize, servings, { label: existingServing.servingSize, servings: existingServing.servings }),
    meal,
  }

  return (
    <div className="serving">
      <div className="serving-head">
        <p><strong>{scaledFood.calories}</strong> kcal<small>{food.brand || food.foodSource}</small></p>
        <BookmarkButton food={scaledFood} isSaved={isSaved(scaledFood)} onToggle={toggleSaved} />
      </div>
      {error && <p className="form-message" role="alert">{error}</p>}
      <dl className="macro-row">
        <div className="carbs"><dt>Carbs</dt><dd>{scaledFood.carbohydrates} g</dd></div>
        <div className="protein"><dt>Protein</dt><dd>{scaledFood.protein} g</dd></div>
        <div className="fat"><dt>Fat</dt><dd>{scaledFood.fats} g</dd></div>
      </dl>
      <div className="serving-fields">
        <label className="serving-field">Serving size<select onChange={(event) => setServingSize(event.target.value)} value={servingSize}>{options.map((option) => <option key={option}>{option}</option>)}</select></label>
        <label className="serving-field">Servings<input inputMode="decimal" min="0.25" onChange={(event) => setServings(event.target.value)} step="0.25" type="number" value={servings} /></label>
        <label className="serving-field">Eaten at<input onChange={(event) => onEatenAt(event.target.value)} type="time" value={eatenAt} /></label>
      </div>
      <details className="nutrient-details">
        <summary>All nutrients</summary>
        <dl>{nutrientFields.map(([label, key, unit]) => <div key={key}><dt>{label}</dt><dd>{describeNutrient([scaledFood], key, scaledFood[key], unit)}</dd></div>)}</dl>
      </details>
      <button className="primary-button serving-add" onClick={() => onSave(scaledFood)} type="button">{isEditing ? 'Save changes' : `Add to ${meal === 'Snack' ? 'Snacks' : meal}`}</button>
    </div>
  )
}
