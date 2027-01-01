import { useState } from 'react'

const NEW_TEAM = '__new__'

// Leaving it empty is fine: most workouts don't belong to a team.
export function TeamField({ onChange, teams, value = '' }) {
  const names = teams.map((team) => team.name)
  const [isTyping, setIsTyping] = useState(false)

  return (
    <label className="compact-field">
      Team
      {isTyping || (value && !names.includes(value))
        ? <input autoFocus={isTyping} onBlur={() => !value && setIsTyping(false)} onChange={(event) => onChange(event.target.value)} placeholder="Team, school or club" value={value} />
        : (
            <select onChange={(event) => { if (event.target.value === NEW_TEAM) { setIsTyping(true); onChange('') } else onChange(event.target.value) }} value={value}>
              <option value="">None</option>
              {names.map((name) => <option key={name} value={name}>{name}</option>)}
              <option value={NEW_TEAM}>Add a team…</option>
            </select>
          )}
    </label>
  )
}
