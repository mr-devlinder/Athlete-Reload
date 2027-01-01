import { useEffect, useState } from 'react'
import { isSameSavedFood, loadSavedFoods, saveFood } from '../../../lib/foodApi'
import { scaleFoodForServing } from '../../../lib/foodServing'
import { SectionHeading } from '../../ui/SectionHeading'
import { getServingOptions, parseStoredServing } from './servingOptions'

export function ServingModal({ canSaveReusable = false, eatenAt, food, meal, onClose, onEatenAt, onSave }) {
  const existingServing = parseStoredServing(food)
  const options = getServingOptions(food)
  const [servingSize, setServingSize] = useState(options.includes(existingServing.servingSize) ? existingServing.servingSize : options[0])
  const [servings, setServings] = useState(existingServing.servings)
  const [savedFoods, setSavedFoods] = useState([])
  const [saveMessage, setSaveMessage] = useState('')
  const [isSavingFood, setIsSavingFood] = useState(false)
  const scaledFood = {
    ...scaleFoodForServing(food, servingSize, servings, {
      label: existingServing.servingSize,
      servings: existingServing.servings,
    }),
    meal,
  }

  const isAlreadySaved = savedFoods.some((savedFood) => isSameSavedFood(savedFood, scaledFood))

  useEffect(() => {
    if (!canSaveReusable) return
    loadSavedFoods().then(setSavedFoods).catch((error) => { console.error(error); setSaveMessage('Saved foods are unavailable right now. Please try again in a moment.') })
  }, [canSaveReusable])

  async function saveReusableFood() {
    if (isAlreadySaved || isSavingFood) return
    setIsSavingFood(true)
    setSaveMessage('')
    try {
      const savedFood = await saveFood(scaledFood)
      setSavedFoods((current) => [savedFood, ...current.filter((item) => !isSameSavedFood(item, savedFood))])
      setSaveMessage('Saved to Saved Foods')
    } catch (error) {
      console.error(error)
      setSaveMessage('That food could not be saved right now. Please try again.')
    } finally {
      setIsSavingFood(false)
    }
  }

  return <div className="modal-backdrop" onClick={onClose}><section className="serving-modal glass-panel" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true"><div className="schedule-header"><SectionHeading eyebrow={canSaveReusable ? 'Edit food' : 'Add food'} title={food.name} /><button className="ghost-close" onClick={onClose} type="button">Close</button></div><div className="serving-preview"><strong>{scaledFood.calories} cal</strong><span>{food.brand || food.foodSource}</span></div><label className="serving-field">Serving size<select value={servingSize} onChange={(event) => { setServingSize(event.target.value); setSaveMessage('') }}>{options.map((option) => <option key={option}>{option}</option>)}</select></label><label className="serving-field">Number of servings<input min="0.25" step="0.25" type="number" value={servings} onChange={(event) => { setServings(event.target.value); setSaveMessage('') }} /></label><label className="serving-field">When did you have it?<input onChange={(event) => onEatenAt(event.target.value)} type="time" value={eatenAt} /></label><div className="serving-total"><span>Total added</span><strong>{scaledFood.calories} calories</strong><small>{scaledFood.protein}g protein · {scaledFood.carbohydrates}g carbs · {scaledFood.fats}g fat</small></div>{canSaveReusable && <><button className="secondary-button" disabled={isAlreadySaved || isSavingFood} onClick={saveReusableFood} type="button">{isAlreadySaved ? 'Already in Saved Foods' : isSavingFood ? 'Saving...' : 'Save to Saved Foods'}</button>{saveMessage && <p className="form-message">{saveMessage}</p>}</>}<button className="primary-button" onClick={() => onSave(scaledFood)} type="button">{canSaveReusable ? 'Save meal changes' : `Add to ${meal}`}</button></section></div>
}
