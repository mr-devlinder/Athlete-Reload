import { useState } from 'react'
import { getCompetition, getSport, getUsualMinutes } from '../../data/sports'
import { isBigGame } from '../../utils/events'
import { Chips } from '../ui/Chips'
import { LocationField } from './LocationField'
import { getEnvironmentForSurface, todayIso } from './scheduleHelpers'
import { TeamField } from './TeamField'

const stages = [{ label: 'Group', value: 'Tournament' }, { label: 'Knockout', value: 'Knockout' }, { label: 'Final', value: 'Final' }]

export function TournamentModal({ athleteProfile, existingGames = [], onDelete, onSave, schedule, teams, tournament }) {
  const sport = athleteProfile?.sport
  const type = getCompetition(sport)
  const word = type.toLowerCase()
  const [draft, setDraft] = useState({
    association: tournament?.association ?? (teams.length === 1 ? teams[0].name : ''),
    endDate: tournament?.endDate ?? todayIso,
    id: tournament?.id,
    location: tournament?.location ?? '',
    locationAt: existingGames.find((game) => game.location === tournament?.location && game.locationAt)?.locationAt ?? null,
    name: tournament?.name ?? '',
    notes: tournament?.notes ?? '',
    startDate: tournament?.startDate ?? todayIso,
  })
  const [games, setGames] = useState(existingGames)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState('')
  const change = (field, value) => setDraft((current) => ({ ...current, [field]: value }))
  const changeGame = (index, field, value) => setGames((current) => current.map((game, at) => (at === index ? { ...game, [field]: value } : game)))

  function addGame() {
    const last = games.at(-1)
    setGames((current) => [...current, { date: last?.date ?? draft.startDate, eventSubtype: 'Tournament', expectedDuration: last?.expectedDuration ?? getUsualMinutes(sport, type), opponent: '', surface: last?.surface ?? '', time: '12:00', venue: '' }])
  }

  async function save(event) {
    event.preventDefault()
    setIsSaving(true)
    setError('')
    const saved = await onSave({ ...draft, name: draft.name.trim() }, games.map((game) => ({
      ...game,
      activityKey: game.activityKey || sport || 'Other',
      association: draft.association,
      environment: getEnvironmentForSurface(game.surface),
      expectedDuration: Number(game.expectedDuration) || getUsualMinutes(sport, type),
      importance: isBigGame({ ...game, type }) ? 'priority' : 'normal',
      load: 'High',
      location: draft.location,
      locationAt: draft.locationAt,
      plannedMinutes: Number(game.expectedDuration) || getUsualMinutes(sport, type),
      title: type,
      type,
    })))
    setIsSaving(false)
    if (!saved) setError('That didn’t save. Check your connection and try again.')
  }

  if (isDeleting) return (
    <div className="event-ask">
      <p>This removes {draft.name}, its {games.length} {games.length === 1 ? word : 'events'} and anything you logged for them. It can’t be undone.</p>
      <div className="event-ask-actions">
        <button className="secondary-button" onClick={() => setIsDeleting(false)} type="button">Go back</button>
        <button className="remove-button" onClick={onDelete} type="button">Delete</button>
      </div>
    </div>
  )

  return (
    <form className="event-form" onSubmit={save}>
      <div className="event-form-scroll">
        <label className="compact-field">Name<input onChange={(event) => change('name', event.target.value)} required value={draft.name} /></label>
        <div className="event-form-row">
          <label className="compact-field">Starts<input onChange={(event) => change('startDate', event.target.value)} required type="date" value={draft.startDate} /></label>
          <label className="compact-field">Ends<input min={draft.startDate} onChange={(event) => change('endDate', event.target.value)} required type="date" value={draft.endDate} /></label>
        </div>
        <div className="event-form-row">
          <LocationField onChange={(value, at) => { change('location', value); change('locationAt', at) }} parentId="schedule-tournament-sheet" schedule={schedule} value={draft.location} />
          <TeamField onChange={(value) => change('association', value)} teams={teams} value={draft.association} />
        </div>
        {games.map((game, index) => (
          <fieldset className="tournament-game" key={game.id ?? index}>
            <legend>{type} {index + 1}</legend>
            <div className="event-form-row">
              <label className="compact-field">Date<input max={draft.endDate} min={draft.startDate} onChange={(event) => changeGame(index, 'date', event.target.value)} required type="date" value={game.date} /></label>
              <label className="compact-field">Time<input onChange={(event) => changeGame(index, 'time', event.target.value)} required type="time" value={game.time} /></label>
              {getSport(sport).opponent && <label className="compact-field">Opponent<input onChange={(event) => changeGame(index, 'opponent', event.target.value)} value={game.opponent} /></label>}
            </div>
            <Chips label="Stage" onChange={(value) => value && changeGame(index, 'eventSubtype', value)} options={stages} showLabel={false} value={game.eventSubtype || 'Tournament'} />
            <button className="text-button" onClick={() => setGames((current) => current.filter((_, at) => at !== index))} type="button">Remove</button>
          </fieldset>
        ))}
        <button className="secondary-button" onClick={addGame} type="button">Add a {word}</button>
        <label className="compact-field">Notes<textarea onChange={(event) => change('notes', event.target.value)} rows={2} value={draft.notes} /></label>
        {tournament && <button className="text-button" onClick={() => setIsDeleting(true)} type="button">Delete tournament</button>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <footer className="event-form-actions"><button className="primary-button" disabled={isSaving || !draft.name.trim()} type="submit">{isSaving ? 'Saving…' : 'Save tournament'}</button></footer>
    </form>
  )
}
