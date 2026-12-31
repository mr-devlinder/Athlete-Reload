import { useState } from 'react'
import { SectionHeading } from '../ui/SectionHeading'
import { SportFields } from '../ui/SportFields'
import { dietaryOptions, goalOptions } from '../../data/profileOptions'
import { ProfileMeasurements } from '../account/ProfileMeasurements'
import { getAgeAccess } from '../../domain/age'

export function OnboardingFlow({ initialDisplayName = '', onComplete }) {
  const [step, setStep] = useState('profile')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [profile, setProfile] = useState({
    displayName: initialDisplayName,
    sport: '',
    sportProfiles: [],
    trainingStyle: 'Team and individual',
    unitSystem: 'imperial',
    physiologySex: '',
    dateOfBirth: '',
    heightCm: null,
    weightKg: null,
    goals: [],
    dietaryPreferences: [],
  })
  const [team, setTeam] = useState('')
  function updateProfile(field, value) {
    setProfile((current) => ({ ...current, [field]: value }))
  }

  function continueFromProfile(eventSubmit) {
    eventSubmit.preventDefault()
    setError('')
    if (!profile.sport) {
      setError('Choose your sport first.')
      return
    }
    if (getAgeAccess(profile).status !== 'allowed') {
      setError('You need to be at least 16 to use Athlete Reload.')
      return
    }
    setStep('nutrition')
  }

  function continueFromNutrition(eventSubmit) {
    eventSubmit.preventDefault()
    setError('')
    setStep('tutorial')
  }

  function toggleDietaryPreference(value) {
    setProfile((current) => {
      const preferences = current.dietaryPreferences ?? []
      const withoutNoPreference = preferences.filter((item) => item !== 'No preference')

      if (value === 'No preference') {
        return { ...current, dietaryPreferences: preferences.includes(value) ? [] : ['No preference'] }
      }

      return {
        ...current,
        dietaryPreferences: withoutNoPreference.includes(value)
          ? withoutNoPreference.filter((item) => item !== value)
          : [...withoutNoPreference, value],
      }
    })
  }

  function toggleGoal(value) {
    setProfile((current) => {
      const goals = current.goals ?? []
      const existing = goals.find((goal) => (goal.name ?? goal) === value)

      return {
        ...current,
        goals: existing
          ? goals.filter((goal) => (goal.name ?? goal) !== value)
          : [...goals, { name: value, priority: goals.length === 0 ? 'primary' : 'secondary' }],
      }
    })
  }

  function setGoalPriority(name, priority) {
    setProfile((current) => ({
      ...current,
      goals: (current.goals ?? []).map((goal) => {
        const goalName = goal.name ?? goal
        if (goalName === name) return { name, priority }
        if (priority === 'primary') return { name: goalName, priority: 'secondary' }
        return typeof goal === 'string' ? { name: goal, priority: 'secondary' } : goal
      }),
    }))
  }

  function continueFromTutorial() {
    setError('')
    setIsSaving(true)
    Promise.resolve(onComplete({ profile, team: team.trim() }))
      .catch((saveError) => {
        console.error(saveError)
        setError('That didn’t save. Check your connection and try again.')
      })
      .finally(() => setIsSaving(false))
  }

  return (
    <section className="onboarding-shell">
      <div className="onboarding-progress" aria-label="Setup progress">
        {['profile', 'nutrition', 'tutorial'].map((item, index) => (
          <span className={step === item ? 'active' : ''} key={item}>
            {index + 1}
          </span>
        ))}
      </div>

      {step === 'profile' && (
        <form className="onboarding-panel glass-panel" onSubmit={continueFromProfile}>
          <SectionHeading title="Let’s get to know you." />

          <label className="select-field">
            What should we call you?
            <input
              autoFocus
              required
              value={profile.displayName}
              onChange={(event) => updateProfile('displayName', event.target.value)}
              placeholder="First name or nickname"
            />
          </label>
          <SportFields onChange={(change) => setProfile((current) => ({ ...current, ...change }))} profile={profile} />
          <div className="onboarding-two-col">
            <label className="select-field">
              Date of birth
              <input max={new Date().toISOString().slice(0, 10)} required type="date" value={profile.dateOfBirth} onChange={(event) => updateProfile('dateOfBirth', event.target.value)} />
              <small className="field-description">You need to be 16 or older. It also sets your food goals.</small>
            </label>
            <label className="select-field">
              Training style
              <select value={profile.trainingStyle} onChange={(event) => updateProfile('trainingStyle', event.target.value)}>
                <option>Team and individual</option>
                <option>Mostly team training</option>
                <option>Mostly individual</option>
              </select>
            </label>
          </div>
          <button className="primary-button" type="submit">Continue</button>
        </form>
      )}

      {step === 'nutrition' && (
        <form className="onboarding-panel glass-panel" onSubmit={continueFromNutrition}>
          <SectionHeading title="What are you working toward?" />
          <ProfileMeasurements profile={profile} onChange={updateProfile} />
          <label className="select-field">
            Biological sex (optional)
            <small className="field-description">Only used to estimate how much energy you need.</small>
            <select value={profile.physiologySex} onChange={(event) => updateProfile('physiologySex', event.target.value)}>
              <option value="">Prefer not to say</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="intersex">Intersex</option>
              <option value="not_listed">Not listed</option>
            </select>
          </label>
          <fieldset className="profile-choice-field onboarding-choice-field">
            <legend>Current goals</legend>
            <div className="profile-choice-grid onboarding-choice-grid">
              {goalOptions.map((goal) => {
                const selected = profile.goals.find((item) => (item.name ?? item) === goal)
                return <label key={goal}><input checked={Boolean(selected)} onChange={() => toggleGoal(goal)} type="checkbox" /><span>{goal}</span>{selected && <select aria-label={`${goal} priority`} value={selected.priority ?? 'secondary'} onChange={(event) => setGoalPriority(goal, event.target.value)}><option value="primary">Primary</option><option value="secondary">Secondary</option></select>}</label>
              })}
            </div>
          </fieldset>
          <fieldset className="profile-choice-field onboarding-choice-field">
            <legend>Dietary preferences</legend>
            <div className="profile-choice-grid simple onboarding-choice-grid">
              {dietaryOptions.map((option) => <label key={option}><input checked={profile.dietaryPreferences.includes(option)} onChange={() => toggleDietaryPreference(option)} type="checkbox" /><span>{option}</span></label>)}
            </div>
          </fieldset>
          <div className="onboarding-form-actions">
            <button className="auth-switch" onClick={() => setStep('profile')} type="button">Back</button>
            <button className="primary-button" type="submit">Continue</button>
          </div>
        </form>
      )}

      {step === 'tutorial' && (
        <section className="onboarding-panel glass-panel">
          <SectionHeading title="How it works." />
          <div className="onboarding-tutorial">
            <article><span>01</span><strong>Plan</strong><p>Add your practices, games and workouts.</p></article>
            <article><span>02</span><strong>Check in</strong><p>Tell us how you feel before each one and get a plan for it.</p></article>
            <article><span>03</span><strong>Fuel and train</strong><p>Log what you eat and drink so your score stays accurate.</p></article>
            <article><span>04</span><strong>Check out</strong><p>Say how it went, and the rest of your day adjusts.</p></article>
          </div>
          <p className="onboarding-note">Athlete Reload isn’t medical advice. If something feels wrong, tell a trainer, a parent or a doctor.</p>
          <label className="select-field">
            Your team (optional)
            <input onChange={(event) => setTeam(event.target.value)} placeholder="Team, school or club" value={team} />
          </label>
          <div className="onboarding-form-actions">
            <button className="auth-switch" onClick={() => setStep('nutrition')} type="button">Back</button>
            <button className="primary-button" disabled={isSaving} onClick={continueFromTutorial} type="button">{isSaving ? 'Saving...' : 'Continue to Schedule'}</button>
          </div>
        </section>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  )
}
