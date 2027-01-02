import { useState } from 'react'
import { allergenLabels, dietFilters, filterRecipes, getDefaultRecipeFilters, getPickMoment, pickGoodPicks, recipeTabs } from '../../../domain/recipes'
import { mealAt } from '../../../domain/voice/day'
import { eventWord } from '../../../domain/voice/words'
import { isEventActionable, parseEventDateTime } from '../../../utils/events'
import { AppIcon } from '../../ui/AppIcon'
import { recipePicture } from './recipePicture'

// Mounted each time it opens, so filters go back to the athlete's own diet.
export default function RecipeCatalog({ entries, onLog, profile, schedule }) {
  const [filters, setFilters] = useState(() => getDefaultRecipeFilters(profile))
  const [open, setOpen] = useState(null)
  const [added, setAdded] = useState('')
  const [now] = useState(() => new Date())
  const sessions = schedule.filter(isEventActionable)
    .map((event) => ({ event, start: parseEventDateTime(event) }))
    .filter(({ start }) => start)
    .sort((first, second) => first.start - second.start)
  const nextEvent = sessions.find(({ start }) => start > now)?.event
  const lastEvent = sessions.findLast(({ start }) => start <= now)?.event
  const { event, moment } = getPickMoment({ lastEvent, nextEvent, now })
  const [tab, setTab] = useState(moment === 'after' ? 'After' : moment === 'anytime' ? 'Meals' : 'Before')

  const picks = pickGoodPicks(tab, { filters, lastEvent, loggedEntries: entries, nextEvent, now, profile })
  const rest = filterRecipes({ ...filters, tab }).filter((recipe) => !picks.includes(recipe))

  function toggleDiet(diet) {
    setFilters((current) => ({ ...current, diets: current.diets.includes(diet) ? current.diets.filter((item) => item !== diet) : [...current.diets, diet] }))
  }

  function log(recipe) {
    const meal = recipe.tabs.length === 1 && recipe.tabs[0] === 'Snacks' ? 'Snack' : mealAt(new Date())
    const { calories, carbohydrates, fats, fiber, protein } = recipe.nutrients
    onLog({ calories, carbohydrates, fats, fiber, foodSource: 'Athlete Reload recipe', meal, name: recipe.name, protein, servings: 1, servingSize: '1 serving', sourceId: `recipe:${recipe.id}`, sourceType: 'recipe', standardServingSize: '1 serving' })
    setAdded(meal === 'Snack' ? 'Snacks' : meal)
  }

  if (open) return (
    <div className="recipe-detail">
      <button className="text-button" onClick={() => { setOpen(null); setAdded('') }} type="button"><AppIcon name="back" size={20} />Recipes</button>
      <img alt="" src={recipePicture(open.photoKey)} />
      <h3>{open.name}</h3>
      <p className="recipe-meta">{open.minutes} min · makes {open.servings}</p>
      <dl className="macro-row">
        <div><dt>Calories</dt><dd>{open.nutrients.calories}</dd></div>
        <div className="carbs"><dt>Carbs</dt><dd>{open.nutrients.carbohydrates} g</dd></div>
        <div className="protein"><dt>Protein</dt><dd>{open.nutrients.protein} g</dd></div>
        <div className="fat"><dt>Fat</dt><dd>{open.nutrients.fats} g</dd></div>
        <div><dt>Fiber</dt><dd>{open.nutrients.fiber} g</dd></div>
      </dl>
      <h4>Ingredients</h4>
      <ul>{open.ingredients.map((line) => <li key={line}>{line}</li>)}</ul>
      <h4>Steps</h4>
      <ol>{open.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      <p className="recipe-meta">{open.allergens.length ? `Contains ${open.allergens.join(', ').toLowerCase()}.` : `None of the ${Object.keys(allergenLabels).length} common allergens are in the ingredients.`} Check your labels.</p>
      <button className="primary-button" onClick={() => log(open)} type="button">Log one serving</button>
      {added && <p className="form-message" role="status">Added to {added}.</p>}
    </div>
  )

  return (
    <div className="recipes">
      <div aria-label="Kind of recipe" className="segmented" role="group">
        {recipeTabs.map((name) => <button aria-pressed={tab === name} key={name} onClick={() => setTab(name)} type="button">{name}</button>)}
      </div>
      <div aria-label="Filters" className="chips" role="group">
        <div>{dietFilters.map((diet) => <button aria-pressed={filters.diets.includes(diet)} key={diet} onClick={() => toggleDiet(diet)} type="button">{diet}</button>)}</div>
      </div>
      {picks.length === 0 ? <p className="empty-note">Nothing here fits all of those filters. Turn one off to see more.</p> : <>
        <h3>Good picks {moment === 'anytime' || !event ? 'right now' : `${moment === 'after' ? 'after' : 'before'} your ${eventWord(event)}`}</h3>
        <ul className="recipe-grid picks">{picks.map((recipe) => <RecipeTile key={recipe.id} onOpen={setOpen} recipe={recipe} star />)}</ul>
        {rest.length > 0 && <><h3>More</h3><ul className="recipe-grid">{rest.map((recipe) => <RecipeTile key={recipe.id} onOpen={setOpen} recipe={recipe} />)}</ul></>}
      </>}
    </div>
  )
}

function RecipeTile({ onOpen, recipe, star }) {
  return (
    <li>
      <button onClick={() => onOpen(recipe)} type="button">
        <img alt="" loading="lazy" src={recipePicture(recipe.photoKey)} />
        <strong>{star && <span aria-label="Good pick">★ </span>}{recipe.name}</strong>
        <small>{recipe.minutes} min · {recipe.nutrients.carbohydrates} g carbs · {recipe.nutrients.protein} g protein</small>
      </button>
    </li>
  )
}
