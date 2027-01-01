import { useState } from 'react'
import { guessEatenAt } from '../../domain/nutrition/eatenAt'

// Which day's food is open and which meal is being logged, so a card can open the log too.
export function useFoodLog(today) {
  const [selectedDate, setSelectedDate] = useState(today)
  const [loggingMeal, setLoggingMeal] = useState(null)
  const [eatenAt, setEatenAt] = useState('')
  const [recipesOpen, setRecipesOpen] = useState(false)

  function startLogging(meal, date = selectedDate) {
    setSelectedDate(date)
    setEatenAt(guessEatenAt(meal, date))
    setLoggingMeal(meal)
  }

  return { eatenAt, loggingMeal, recipesOpen, selectedDate, setEatenAt, setRecipesOpen, setSelectedDate, startLogging, stopLogging: () => setLoggingMeal(null) }
}
