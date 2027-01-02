import { format, parseISO } from 'date-fns'
import { lazy, Suspense, useMemo, useState } from 'react'
import { stampIntake } from '../../domain/nutrition/eatenAt'
import { changeWaterLog } from '../../domain/nutrition/waterLog'
import { getFoodReason } from '../../domain/voice/food'
import { eventWord } from '../../domain/voice/words'
import { isEventActionable, parseEventDateTime } from '../../utils/events'
import { getHydrationGuidance, getNutritionProgressParts, getNutritionTargets, getNutritionTotals } from '../../lib/nutrition'
import { AppIcon } from '../ui/AppIcon'
import { Dialog, Popover, Sheet } from '../ui/overlays/OverlayPrimitives'
import { FoodLogModal } from './food/FoodLogModal'
import { MealDetailModal } from './food/MealDetailModal'
import { NutritionCalendar } from './food/NutritionCalendar'
import { NutritionDetailsModal } from './food/NutritionDetailsModal'
import { ServingModal } from './food/ServingModal'
import { WaterCard } from './food/WaterCard'
import { recipePicture } from './recipes/recipePicture'

const RecipeCatalog = lazy(() => import('./recipes/RecipeCatalog'))

const mealCards = ['Breakfast', 'Lunch', 'Dinner', 'Snacks']

export function FoodAndWater({ athleteProfile, checkouts, log, nutritionHistory = [], onSaveWellness, schedule, showTargets = true }) {
  const today = format(new Date(), 'yyyy-MM-dd')
  const { eatenAt, loggingMeal, recipesOpen, selectedDate, setEatenAt, setRecipesOpen, setSelectedDate, startLogging, stopLogging } = log
  const [isDateOpen, setIsDateOpen] = useState(false)
  const [waterTime, setWaterTime] = useState(null)
  const [selectedFood, setSelectedFood] = useState(null)
  const [openMeal, setOpenMeal] = useState(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const wellness = nutritionHistory.find((entry) => entry.date === selectedDate) ?? { date: selectedDate, hydrationMl: 0, nutritionEntries: [] }
  const entries = wellness.nutritionEntries ?? []
  const totals = getNutritionTotals(entries)
  const targets = useMemo(() => getNutritionTargets(athleteProfile, schedule, selectedDate, checkouts), [athleteProfile, checkouts, schedule, selectedDate])
  const visibleTargets = showTargets ? targets : {}
  const hydrationGuidance = getHydrationGuidance(athleteProfile, schedule, selectedDate, checkouts)
  const reason = showTargets && selectedDate === today ? getFoodReason(targets.day, { eaten: totals.calories, goal: targets.calories }) : ''
  const unitSystem = athleteProfile?.unitSystem ?? 'imperial'
  const hydrationGoalMl = hydrationGuidance.midpointMl

  function save(next) {
    onSaveWellness?.({ ...wellness, ...next, date: selectedDate })
  }

  function changeWater(amountMl) {
    const stamp = waterTime != null || selectedDate !== today ? stampIntake(selectedDate, waterTime || '12:00') : { loggedAt: new Date().toISOString() }
    save(changeWaterLog(wellness, amountMl, stamp.loggedAt, stamp.addedAt))
  }

  function addFood(food) {
    save({ nutritionEntries: [...entries, { ...food, id: `food-${Date.now()}`, ...stampIntake(selectedDate, eatenAt) }] })
    stopLogging()
    setSelectedFood(null)
  }

  function changeFood(food) {
    const { entryId, food: saved } = selectedFood
    // Only a new time counts as a new answer to when it was eaten.
    const time = eatenAt === timeOf(saved) ? {} : stampIntake(selectedDate, eatenAt)
    save({ nutritionEntries: entries.map((entry) => (entry.id === entryId ? { ...food, addedAt: entry.addedAt, id: entry.id, loggedAt: entry.loggedAt, ...time } : entry)) })
    setSelectedFood(null)
  }

  // A recipe is food being eaten now, whichever day is open above.
  function logRecipe(food) {
    const day = nutritionHistory.find((entry) => entry.date === today) ?? { date: today, hydrationMl: 0, nutritionEntries: [] }
    onSaveWellness?.({ ...day, nutritionEntries: [...(day.nutritionEntries ?? []), { ...food, id: `food-${Date.now()}`, ...stampIntake(today, '') }] })
  }

  function removeFood(id) {
    save({ nutritionEntries: entries.filter((entry) => entry.id !== id) })
  }

  const nextToday = schedule.find((event) => event.date === today && isEventActionable(event) && parseEventDateTime(event) > new Date())
  const displayedDate = selectedDate === today ? 'Today' : format(parseISO(selectedDate), 'EEE, MMM d')

  return (
    <div className="food">
      <div className="section-heading-row">
        <h2 className="section-title">Food and water</h2>
        <Popover label="Choose a day" onOpenChange={setIsDateOpen} open={isDateOpen} placement="bottom-end" trigger={<button className="text-button" type="button">{displayedDate}<AppIcon name="chevron" size={17} /></button>}>
          <NutritionCalendar onClose={() => setIsDateOpen(false)} onSelect={setSelectedDate} selectedDate={selectedDate} today={today} />
        </Popover>
      </div>

      <div className="food-grid">
        <section aria-label="Food" className="card">
          <div className="food-total">
            <p><strong>{Math.round(totals.calories)}</strong> {visibleTargets.calories > 0 ? `of ${Math.round(visibleTargets.calories)} kcal` : 'kcal'}</p>
            <button className="text-button" onClick={() => setDetailsOpen(true)} type="button">Nutrients</button>
          </div>
          {reason && <p className="food-reason">{reason}</p>}
          <div className="food-macros">
            <Macro label="Carbs" target={visibleTargets.carbohydrates} value={totals.carbohydrates} />
            <Macro label="Protein" target={visibleTargets.protein} value={totals.protein} />
            <Macro label="Fat" target={visibleTargets.fats} value={totals.fats} />
          </div>
          <ul className="food-meals">
            {mealCards.map((meal) => <MealRow entries={entries} key={meal} meal={meal} onLog={(name) => startLogging(name)} onOpen={setOpenMeal} />)}
          </ul>
        </section>

        <WaterCard goalMl={hydrationGoalMl} history={nutritionHistory} isToday={selectedDate === today} loggedMl={wellness.hydrationMl} onChange={changeWater} onTime={setWaterTime} time={waterTime} unitSystem={unitSystem} />
      </div>

      <button className="recipes-card" onClick={() => setRecipesOpen(true)} style={{ '--picture': `url("${recipePicture('banana-oats')}")` }} type="button">
        <strong>Recipes</strong>
        <span>{nextToday ? `Good picks before your ${eventWord(nextToday)}` : 'Breakfast, meals and snacks'}</span>
      </button>

      <p className="food-note">Food data from <a href="https://www.opennutrition.app" rel="noreferrer" target="_blank">OpenNutrition</a>.</p>

      {recipesOpen && <Sheet className="nutrition-overlay-sheet" onClose={() => setRecipesOpen(false)} open title="Recipes"><Suspense fallback={<div className="page-skeleton" role="status">Loading…</div>}><RecipeCatalog entries={nutritionHistory.find((entry) => entry.date === today)?.nutritionEntries ?? []} onLog={logRecipe} profile={athleteProfile} schedule={schedule} /></Suspense></Sheet>}
      {loggingMeal && <Sheet className="nutrition-overlay-sheet" onClose={() => stopLogging()} open title="Log food"><FoodLogModal initialMeal={loggingMeal} onSelectFood={(food, meal) => setSelectedFood({ food, meal })} eatenAt={eatenAt} onEatenAt={setEatenAt} onSave={addFood} /></Sheet>}
      {selectedFood && <Dialog className="nutrition-overlay-dialog" onClose={() => setSelectedFood(null)} open title={selectedFood.food.name}><ServingModal food={selectedFood.food} isEditing={Boolean(selectedFood.entryId)} meal={selectedFood.meal} eatenAt={eatenAt} onEatenAt={setEatenAt} onSave={selectedFood.entryId ? changeFood : addFood} /></Dialog>}
      {openMeal && <Dialog className="nutrition-overlay-dialog" onClose={() => setOpenMeal(null)} open title={openMeal === 'Snack' ? 'Snacks' : openMeal}><MealDetailModal date={selectedDate} entries={entries} meal={openMeal} onDateChange={setSelectedDate} onDelete={removeFood} onEdit={(entry) => { setOpenMeal(null); setEatenAt(timeOf(entry)); setSelectedFood({ food: entry, meal: openMeal, entryId: entry.id }) }} /></Dialog>}
      {detailsOpen && <Dialog className="nutrition-overlay-dialog" onClose={() => setDetailsOpen(false)} open title="Nutrition details"><NutritionDetailsModal entries={entries} hydrationMl={wellness.hydrationMl} targets={visibleTargets} totals={totals} unitSystem={unitSystem} /></Dialog>}
    </div>
  )
}

const timeOf = (entry) => (entry.loggedAt ? format(new Date(entry.loggedAt), 'HH:mm') : '')

function MealRow({ entries, meal, onLog, onOpen }) {
  const key = meal === 'Snacks' ? 'Snack' : meal
  const mealEntries = entries.filter((entry) => entry.meal === key)
  return (
    <li>
      <button className="food-meal-name" disabled={!mealEntries.length} onClick={() => onOpen(key)} type="button">
        <AppIcon name={meal.toLowerCase()} size={20} />
        <span>{meal}{mealEntries.length > 0 && <small>{mealEntries.length} item{mealEntries.length === 1 ? '' : 's'} · {Math.round(getNutritionTotals(mealEntries).calories)} kcal</small>}</span>
      </button>
      <button aria-label={`Log ${meal.toLowerCase()}`} className="secondary-button compact-action" onClick={() => onLog(key)} type="button">Log</button>
    </li>
  )
}

function Macro({ label, target, value }) {
  const progress = getNutritionProgressParts(value, target, target !== undefined)
  const percent = target ? Math.min(100, Math.round((Number(value) / Number(target)) * 100)) : 0
  return (
    <div>
      <p><span>{label}</span><b>{progress.current}</b>{progress.target != null && ` / ${progress.target}`} g</p>
      {target > 0 && <Bar label={`${label} logged`} percent={percent} />}
    </div>
  )
}

function Bar({ label, percent }) {
  return <div aria-label={label} aria-valuemax="100" aria-valuemin="0" aria-valuenow={percent} className="bar" role="progressbar"><i style={{ width: `${percent}%` }} /></div>
}
