import { useState } from 'react'
import { SportFields } from '../ui/SportFields'
import { dietaryOptions, goalOptions } from '../../data/profileOptions'
import { ProfileMeasurements } from './ProfileMeasurements'
import { getAgeAccess } from '../../domain/age'
import { Sheet } from '../ui/overlays/OverlayPrimitives'

function ensurePrimaryGoal(goals) {
  if (goals.length === 0 || goals.some((goal) => goal.priority === 'primary')) return goals
  return goals.map((goal, index) => ({ ...goal, priority: index === 0 ? 'primary' : 'secondary' }))
}

export function AthleteProfileModal({ profile, onClose, onSave }) {
  const [draft, setDraft] = useState(() => ({
    ...(profile ?? {}),
    goals: ensurePrimaryGoal((profile?.goals ?? []).map((goal) => typeof goal === 'string' ? { name: goal, priority: 'secondary' } : goal)),
  }))
  const [isSaving, setIsSaving] = useState(false)
  const [message, setMessage] = useState('')

  function toggleListValue(field, value) {
    setDraft((current) => {
      const values = current[field] ?? []
      if (field === 'dietaryPreferences') {
        if (value === 'No preference') {
          return { ...current, [field]: values.includes(value) ? [] : ['No preference'] }
        }

        const withoutNoPreference = values.filter((item) => item !== 'No preference')
        return { ...current, [field]: withoutNoPreference.includes(value) ? withoutNoPreference.filter((item) => item !== value) : [...withoutNoPreference, value] }
      }
      return { ...current, [field]: values.includes(value) ? values.filter((item) => item !== value) : [...values, value] }
    })
  }

  function toggleGoal(value) {
    setDraft((current) => {
      const goals = current.goals ?? []
      const existing = goals.find((goal) => (goal.name ?? goal) === value)
      const normalizedGoals = goals.map((goal) => typeof goal === 'string' ? { name: goal, priority: 'secondary' } : goal)
      return {
        ...current,
        goals: existing
          ? ensurePrimaryGoal(normalizedGoals.filter((goal) => goal.name !== value))
          : ensurePrimaryGoal([...normalizedGoals, { name: value, priority: 'secondary' }]),
      }
    })
  }

  function setGoalPriority(name, priority) {
    setDraft((current) => {
      const goals = (current.goals ?? []).map((goal) => {
        const goalName = goal.name ?? goal
        if (goalName === name) return { name, priority }
        if (priority === 'primary') return { name: goalName, priority: 'secondary' }
        return typeof goal === 'string' ? { name: goal, priority: 'secondary' } : goal
      })
      return { ...current, goals: ensurePrimaryGoal(goals) }
    })
  }

  async function save(event) {
    event.preventDefault()
    setIsSaving(true)
    setMessage('')

    if (!draft.sport) {
      setMessage('Choose your sport.')
      setIsSaving(false)
      return
    }
    if (getAgeAccess(draft).status !== 'allowed') {
      setMessage('You need to be at least 16 to use Athlete Reload.')
      setIsSaving(false)
      return
    }

    try {
      await onSave(draft)
      onClose()
    } catch (error) {
      console.error(error)
      setMessage('That didn’t save. Check your connection and try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Sheet className="athlete-profile-overlay" onClose={onClose} open title="Your profile">
      <section className="athlete-profile-modal">

        <form className="settings-form" onSubmit={save}>
          {message && <p className="form-error" role="alert">{message}</p>}
          <label className="select-field">
            Name
            <input required value={draft.displayName ?? ''} onChange={(event) => setDraft((current) => ({ ...current, displayName: event.target.value }))} />
          </label>
          <SportFields onChange={(change) => setDraft((current) => ({ ...current, ...change }))} profile={draft} />
          <label className="select-field">
            Training style
            <select value={draft.trainingStyle ?? 'Team and individual'} onChange={(event) => setDraft((current) => ({ ...current, trainingStyle: event.target.value }))}>
              <option>Team and individual</option>
              <option>Mostly team training</option>
              <option>Mostly individual</option>
            </select>
          </label>
          <label className="select-field">
            Biological sex (optional)
            <small className="field-description">Only used to estimate how much energy you need.</small>
            <select value={draft.physiologySex ?? draft.biologicalSex ?? ''} onChange={(event) => setDraft((current) => ({ ...current, physiologySex: event.target.value }))}>
              <option value="">Prefer not to say</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="intersex">Intersex</option>
              <option value="not_listed">Not listed</option>
            </select>
          </label>
          <ProfileMeasurements profile={draft} onChange={(field, value) => setDraft((current) => ({ ...current, [field]: value }))} />
          <label className="select-field">
            Date of birth
            <input max={new Date().toISOString().slice(0, 10)} required type="date" value={draft.dateOfBirth ?? ''} onChange={(event) => setDraft((current) => ({ ...current, dateOfBirth: event.target.value }))} />
            <small className="field-description">You need to be 16 or older. It also sets your food goals.</small>
          </label>
          <fieldset className="profile-choice-field">
            <legend>Goals</legend>
            <p>Pick what matters now, and make the biggest one primary.</p>
            <div className="profile-choice-grid">
              {goalOptions.map((goal) => {
                const selected = (draft.goals ?? []).find((item) => (item.name ?? item) === goal)
                return <label key={goal}><input checked={Boolean(selected)} onChange={() => toggleGoal(goal)} type="checkbox" /><span>{goal}</span>{selected && <select aria-label={`Priority for ${goal}`} className="goal-priority-select" value={selected.priority ?? 'secondary'} onChange={(event) => setGoalPriority(goal, event.target.value)}><option value="primary">Primary</option><option value="secondary">Secondary</option></select>}</label>
              })}
            </div>
          </fieldset>
          <fieldset className="profile-choice-field">
            <legend>Dietary preferences (optional)</legend>
            <div className="profile-choice-grid simple">
              {dietaryOptions.map((option) => <label key={option}><input checked={(draft.dietaryPreferences ?? []).includes(option)} onChange={() => toggleListValue('dietaryPreferences', option)} type="checkbox" /><span>{option}</span></label>)}
            </div>
          </fieldset>
          <button className="primary-button" disabled={isSaving} type="submit">{isSaving ? 'Saving...' : 'Save profile'}</button>
        </form>
      </section>
    </Sheet>
  )
}
