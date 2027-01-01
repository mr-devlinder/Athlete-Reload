import { useState } from 'react'
import { guessEatenAt } from '../../domain/nutrition/eatenAt'

// Which day's food is open and which meal is being logged, so a card can open the log too.
export function useFoodLog(today) {
  const [selectedDate, setSelectedDate] = useState(today)
  const [loggingMeal, setLoggingMeal] = useState(null)
  const [eatenAt, setEatenAt] = useState('')

  function startLogging(meal, date = selectedDate) {
    setSelectedDate(date)
    setEatenAt(guessEatenAt(meal, date))
    setLoggingMeal(meal)
  }

  return { eatenAt, loggingMeal, selectedDate, setEatenAt, setSelectedDate, startLogging, stopLogging: () => setLoggingMeal(null) }
}
