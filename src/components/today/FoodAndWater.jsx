import { format, parseISO } from 'date-fns'
import { useMemo, useState } from 'react'
import { changeWaterLog } from '../../domain/nutrition/waterLog'
import { buildDailyFuelingContext } from '../../domain/nutrition/dailyFuelingContext'
import { getHydrationGuidance, getNutritionProgressParts, getNutritionTargets, getNutritionTotals } from '../../lib/nutrition'
import { fluidOuncesToMilliliters, formatHydration } from '../../utils/units'
import { AppIcon } from '../ui/AppIcon'
import { Dialog, Popover, Sheet } from '../ui/overlays/OverlayPrimitives'
import { FoodLogModal } from './food/FoodLogModal'
import { MealDetailModal } from './food/MealDetailModal'
import { NutritionCalendar } from './food/NutritionCalendar'
import { NutritionDetailsModal } from './food/NutritionDetailsModal'
import { ServingModal } from './food/ServingModal'

const imperialWaterAmounts = [8, 16, 24]

const metricWaterAmounts = [250, 500, 750]

const mealCards = ['Breakfast', 'Lunch', 'Dinner', 'Snacks']

export function FoodAndWater({ athleteProfile, nutritionHistory = [], onSaveWellness, schedule, showTargets = true }) {
  const today = format(new Date(), 'yyyy-MM-dd')
  const [selectedDate, setSelectedDate] = useState(today)
  const [isDateOpen, setIsDateOpen] = useState(false)
  const [loggingMeal, setLoggingMeal] = useState(null)
  const [selectedFood, setSelectedFood] = useState(null)
  const [openMeal, setOpenMeal] = useState(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const wellness = nutritionHistory.find((entry) => entry.date === selectedDate) ?? { date: selectedDate, hydrationMl: 0, nutritionEntries: [] }
  const entries = wellness.nutritionEntries ?? []
  const hasHydrationLogs = Number(wellness.hydrationMl) > 0
  const totals = getNutritionTotals(entries)
  const targets = useMemo(() => getNutritionTargets(athleteProfile, schedule, selectedDate), [athleteProfile, schedule, selectedDate])
  const visibleTargets = showTargets ? targets : {}
  const hydrationGuidance = getHydrationGuidance(athleteProfile, schedule, selectedDate)
  const fuelingContext = buildDailyFuelingContext({ athleteProfile, date: selectedDate, entries, hydrationMl: wellness.hydrationMl, schedule })
  const unitSystem = athleteProfile?.unitSystem ?? 'imperial'
  const quickWaterAmounts = unitSystem === 'metric' ? metricWaterAmounts : imperialWaterAmounts
  const hydrationGoalMl = hydrationGuidance.midpointMl
  const hydrationProgress = Math.min(100, Math.round((Number(wellness.hydrationMl ?? 0) / hydrationGoalMl) * 100))
  const waterNudge = unitSystem === 'metric' ? 50 : 1
  const waterUnit = unitSystem === 'metric' ? 'mL' : 'oz'

  function save(next) {
    onSaveWellness?.({ ...wellness, ...next, date: selectedDate })
  }

  function changeWater(amount) {
    const amountMl = unitSystem === 'metric' ? amount : fluidOuncesToMilliliters(amount)
    save(changeWaterLog(wellness, amountMl, selectedDate === today ? new Date().toISOString() : null))
  }

  function removeFood(id) {
    save({ nutritionEntries: entries.filter((entry) => entry.id !== id) })
  }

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
          <div className="food-macros">
            <Macro label="Carbs" target={visibleTargets.carbohydrates} value={totals.carbohydrates} />
            <Macro label="Protein" target={visibleTargets.protein} value={totals.protein} />
            <Macro label="Fat" target={visibleTargets.fats} value={totals.fats} />
          </div>
          <ul className="food-meals">
            {mealCards.map((meal) => <MealRow entries={entries} key={meal} meal={meal} onLog={setLoggingMeal} onOpen={setOpenMeal} />)}
          </ul>
        </section>

        <div className="food-side">
          <section aria-label="Water" className="card">
            <div className="food-total"><p><strong>{hasHydrationLogs ? formatHydration(wellness.hydrationMl, unitSystem) : 'No water yet'}</strong> of about {formatHydration(hydrationGoalMl, unitSystem)}</p></div>
            <Bar label="Water logged" percent={hydrationProgress} />
            <div className="water-buttons">
              <button aria-label={`Remove ${waterNudge} ${waterUnit}`} onClick={() => changeWater(-waterNudge)} type="button"><AppIcon name="minus" size={17} /></button>
              {quickWaterAmounts.map((amount) => <button aria-label={`Add ${amount} ${waterUnit}`} key={amount} onClick={() => changeWater(amount)} type="button">+{amount} {waterUnit}</button>)}
              <button aria-label={`Add ${waterNudge} ${waterUnit}`} onClick={() => changeWater(waterNudge)} type="button"><AppIcon name="plus" size={17} /></button>
            </div>
            {!!wellness.mealTiming?.waterEntries?.length && <details className="food-timing">
              <summary>Water log<AppIcon name="chevron" size={18} /></summary>
              <ol>{wellness.mealTiming.waterEntries.map(({ amountMl, loggedAt }, index) =>
                <li key={index}><time>{loggedAt ? format(new Date(loggedAt), 'h:mm a') : 'Untimed'}</time>{formatHydration(amountMl, unitSystem)}</li>
              )}</ol>
            </details>}
          </section>

          <details className="card food-timing" open={fuelingContext.eventCount > 0 || undefined}>
            <summary><h3>When to eat</h3><AppIcon name="chevron" size={18} /></summary>
            <ol>{fuelingContext.moments.map((item) => <li key={`${item.time}-${item.title}`}><time>{item.time}</time><div><strong>{item.title}</strong><p>{item.guidance}</p></div></li>)}</ol>
          </details>
        </div>
      </div>

      <p className="food-note">{showTargets && 'Targets are estimates, not a prescription. '}Food data from <a href="https://www.opennutrition.app" rel="noreferrer" target="_blank">OpenNutrition</a>.</p>

      {loggingMeal && <Sheet className="nutrition-overlay-sheet" onClose={() => setLoggingMeal(null)} open title={`Log food to ${loggingMeal}`}><FoodLogModal initialMeal={loggingMeal} onClose={() => setLoggingMeal(null)} onSelectFood={(food, meal) => setSelectedFood({ food, meal })} onSave={(food) => { save({ nutritionEntries: [...entries, { ...food, id: `food-${Date.now()}`, loggedAt: new Date().toISOString() }] }); setLoggingMeal(null) }} /></Sheet>}
      {selectedFood && <Dialog className="nutrition-overlay-dialog" onClose={() => setSelectedFood(null)} open title={selectedFood.food.name}><ServingModal canSaveReusable={Boolean(selectedFood.entryId)} food={selectedFood.food} meal={selectedFood.meal} onClose={() => setSelectedFood(null)} onSave={(food) => { save({ nutritionEntries: selectedFood.entryId ? entries.map((entry) => entry.id === selectedFood.entryId ? { ...food, id: entry.id, loggedAt: entry.loggedAt } : entry) : [...entries, { ...food, id: `food-${Date.now()}`, loggedAt: new Date().toISOString() }] }); setSelectedFood(null); setLoggingMeal(null) }} /></Dialog>}
      {openMeal && <Dialog className="nutrition-overlay-dialog" onClose={() => setOpenMeal(null)} open title={openMeal === 'Snack' ? 'Snacks' : openMeal}><MealDetailModal date={selectedDate} entries={entries} meal={openMeal} onClose={() => setOpenMeal(null)} onDateChange={setSelectedDate} onDelete={removeFood} onEdit={(entry) => { setOpenMeal(null); setSelectedFood({ food: entry, meal: openMeal, entryId: entry.id }) }} /></Dialog>}
      {detailsOpen && <Dialog className="nutrition-overlay-dialog" onClose={() => setDetailsOpen(false)} open title="Nutrition details"><NutritionDetailsModal entries={entries} hydrationMl={wellness.hydrationMl} onClose={() => setDetailsOpen(false)} targets={visibleTargets} totals={totals} unitSystem={unitSystem} /></Dialog>}
    </div>
  )
}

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
