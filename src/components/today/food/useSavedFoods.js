import { useEffect, useState } from 'react'
import { isSameSavedFood, loadSavedFoods, removeSavedFood, saveFood } from '../../../lib/foodApi'

// The athlete's saved foods, and one tap to add or remove any food.
export function useSavedFoods() {
  const [savedFoods, setSavedFoods] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    loadSavedFoods().then(setSavedFoods).catch(() => setError('Your saved foods didn’t load. Check your connection.'))
  }, [])

  const isSaved = (food) => savedFoods.some((item) => isSameSavedFood(item, food))

  async function toggleSaved(food) {
    setError('')
    const existing = savedFoods.find((item) => isSameSavedFood(item, food))
    try {
      if (existing) {
        await removeSavedFood(existing.savedFoodId)
        setSavedFoods((current) => current.filter((item) => !isSameSavedFood(item, food)))
      } else {
        const saved = await saveFood(food)
        setSavedFoods((current) => [saved, ...current.filter((item) => !isSameSavedFood(item, saved))])
      }
    } catch (failure) {
      console.error(failure)
      setError(`Couldn’t ${existing ? 'remove' : 'save'} ${food.name}. Check your connection and try again.`)
    }
  }

  return { error, isSaved, savedFoods, toggleSaved }
}
