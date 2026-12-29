import { useEffect, useMemo, useState } from 'react'
import { getFoodCuratorStatus, validateCuratorFood, verifyFood } from '../../../lib/foodApi'
import { clearDraft, loadDraft, saveDraft } from '../../../utils/draftStorage'

const manualNutrientFields = [
  ['fiber', 'Fiber', 'g'], ['sugar', 'Sugar', 'g'], ['saturatedFat', 'Saturated fat', 'g'],
  ['polyunsaturatedFat', 'Polyunsaturated fat', 'g'], ['monounsaturatedFat', 'Monounsaturated fat', 'g'], ['transFat', 'Trans fat', 'g'],
  ['cholesterol', 'Cholesterol', 'mg'], ['sodium', 'Sodium', 'mg'], ['potassium', 'Potassium', 'mg'],
  ['vitaminA', 'Vitamin A', 'mcg RAE'], ['vitaminC', 'Vitamin C', 'mg'], ['vitaminD', 'Vitamin D', 'mcg'],
  ['vitaminE', 'Vitamin E', 'mg'], ['vitaminK', 'Vitamin K', 'mcg'], ['calcium', 'Calcium', 'mg'], ['iron', 'Iron', 'mg'],
]

export function ManualFoodForm({ meal, onCancel, onSave }) {
  const identity = useMemo(() => ({ accountId: 'active-session', feature: 'nutrition-manual', scope: meal }), [meal])
  const [draft, setDraft] = useState(() => loadDraft(identity) ?? { brand: '', calories: '', carbohydrates: '', fats: '', name: '', protein: '', servingWeight: '', servingWeightUnit: 'g', standardServingSize: '1 serving' })
  const [isCurator, setIsCurator] = useState(false)
  const [jsonEntry, setJsonEntry] = useState('')
  const [curatorMessage, setCuratorMessage] = useState('')
  const [preview, setPreview] = useState(null)

  useEffect(() => { getFoodCuratorStatus().then(setIsCurator).catch(() => setIsCurator(false)) }, [])
  useEffect(() => { saveDraft(identity, draft) }, [draft, identity])

  function update(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  function submit(event) {
    event.preventDefault()
    clearDraft(identity)
    onSave(draftToFood(draft, meal))
  }

  function discard() {
    clearDraft(identity)
    onCancel()
  }

  async function previewVerifiedFood() {
    setCuratorMessage('')
    try {
      const food = jsonEntry.trim() ? JSON.parse(jsonEntry) : draftToFood(draft, meal)
      const result = await validateCuratorFood(food)
      setPreview(result)
      setCuratorMessage(result.valid ? 'Validation passed. Review the preview before saving.' : result.duplicate ? `A matching verified food already exists: ${result.duplicate.display_name || result.duplicate.food?.name}.` : result.errors?.join(' '))
    } catch {
      setPreview(null)
      setCuratorMessage('Enter valid food JSON or complete the manual form.')
    }
  }

  async function saveVerifiedFood() {
    if (!preview?.valid) return
    try {
      const verified = await verifyFood(preview.food)
      setCuratorMessage(`${verified.name} is now in the verified Athlete Reload catalog.`)
      setPreview(null)
    } catch {
      setCuratorMessage('The verified food could not be saved right now.')
    }
  }

  return (
    <form className="manual-food-form" onSubmit={submit}>
      <div className="manual-food-heading"><div><strong>Manual food entry</strong><span>Saved in this session until you add or discard it.</span></div><button onClick={discard} type="button">Discard</button></div>
      {isCurator && <details className="manual-nutrients curator-entry"><summary>Curator JSON entry <span>Optional</span></summary><label>Food JSON<textarea value={jsonEntry} onChange={(event) => { setJsonEntry(event.target.value); setPreview(null) }} placeholder='{"name":"Food name","calories":100,"protein":5,"carbohydrates":15,"fats":2,"standardServingSize":"1 serving"}' /></label></details>}
      <div className="manual-food-grid identity">
        <label>Food name<input autoFocus required={!jsonEntry.trim()} value={draft.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. Homemade granola" /></label>
        <label>Brand (optional)<input value={draft.brand} onChange={(event) => update('brand', event.target.value)} placeholder="Brand or restaurant" /></label>
        <label>Standard serving size<input value={draft.standardServingSize} onChange={(event) => update('standardServingSize', event.target.value)} placeholder="e.g. 1 large egg" /></label>
        <label>Weight for standard serving<span><input min="0" step="0.1" type="number" value={draft.servingWeight} onChange={(event) => update('servingWeight', event.target.value)} /><select aria-label="Serving weight unit" value={draft.servingWeightUnit} onChange={(event) => update('servingWeightUnit', event.target.value)}><option value="g">g</option><option value="mL">mL</option></select></span></label>
      </div>
      <div className="manual-food-grid macros">
        <NutrientInput field="calories" label="Calories" required={!jsonEntry.trim()} unit="kcal" value={draft.calories} onChange={update} />
        <NutrientInput field="carbohydrates" label="Carbohydrates" unit="g" value={draft.carbohydrates} onChange={update} />
        <NutrientInput field="fats" label="Fats" unit="g" value={draft.fats} onChange={update} />
        <NutrientInput field="protein" label="Protein" unit="g" value={draft.protein} onChange={update} />
      </div>
      <details className="manual-nutrients"><summary>More nutrients <span>Optional</span></summary><div className="manual-food-grid nutrients">{manualNutrientFields.map(([field, label, unit]) => <NutrientInput field={field} key={field} label={label} unit={unit} value={draft[field] ?? ''} onChange={update} />)}</div></details>
      {isCurator && <div className="curator-preview-actions"><button className="secondary-button" onClick={previewVerifiedFood} type="button">Preview verified food</button>{preview?.valid && <button className="primary-button" onClick={saveVerifiedFood} type="button">Save to verified catalog</button>}</div>}
      {curatorMessage && <p className="form-message" role="status">{curatorMessage}</p>}
      <button className="primary-button" type="submit">Add to {meal === 'Snack' ? 'Snacks' : meal}</button>
    </form>
  )
}

function draftToFood(draft, meal) {
    const standardServingSize = draft.standardServingSize.trim() || '1 serving'
    const food = { brand: draft.brand.trim(), foodSource: 'Manual entry', meal, name: draft.name.trim(), servingSize: standardServingSize, standardServingSize, servingWeightUnit: draft.servingWeightUnit, servings: 1 }
    if (draft.servingWeight !== '') food.servingWeight = Number(draft.servingWeight)
    ;['calories', 'protein', 'carbohydrates', 'fats', ...manualNutrientFields.map(([key]) => key)].forEach((key) => {
      if (draft[key] !== '') food[key] = Number(draft[key])
    })
    return food
}

function NutrientInput({ field, label, onChange, required = false, unit, value }) {
  return <label>{label}<span><input min="0" required={required} step="0.1" type="number" value={value} onChange={(event) => onChange(field, event.target.value)} /><em>{unit}</em></span></label>
}
