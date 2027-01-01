import { useState } from 'react'

export function TeamsPanel({ onAdd, onRemove, onRename, teams }) {
  const [name, setName] = useState('')

  async function add(event) {
    event.preventDefault()
    if (!name.trim()) return
    await onAdd(name)
    setName('')
  }

  return (
    <div className="association-list">
      {teams.map((team) => (
        <div className="association-row" key={team.id}>
          <input aria-label={`Rename ${team.name}`} onChange={(event) => onRename(team.id, event.target.value)} value={team.name} />
          <button className="remove-button compact-action" onClick={() => onRemove(team.id)} type="button">Remove</button>
        </div>
      ))}
      <form className="association-add" onSubmit={add}>
        <input aria-label="New team" onChange={(event) => setName(event.target.value)} placeholder="Team, school or club" value={name} />
        <button className="secondary-button compact-action" type="submit">Add</button>
      </form>
    </div>
  )
}
