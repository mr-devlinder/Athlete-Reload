import { useState } from 'react'
import { getCompetitionLabel, getDefaultCompetitionMinutes, getSportSurfaces } from '../../data/sportProfiles'
import { Select } from '../ui/FormControls'
import { SectionHeading } from '../ui/SectionHeading'
import { LocationField } from './LocationField'
import { todayIso, getEnvironmentForSurface } from './scheduleHelpers'

export function TournamentModal({ associations, athleteProfile, existingGames = [], mode = 'create', tournament, onClose, onDelete, onSave }) {
  const competitionLabel = getCompetitionLabel(athleteProfile?.sport)
  const defaultGameMinutes = getDefaultCompetitionMinutes(athleteProfile?.sport)
  const defaultSurface = getSportSurfaces(athleteProfile?.sport)[0] ?? 'Other'
  const [draft, setDraft] = useState({
    association: tournament?.association ?? 'Personal',
    endDate: tournament?.endDate ?? todayIso,
    id: tournament?.id,
    location: tournament?.location ?? '',
    name: tournament?.name ?? '',
    notes: tournament?.notes ?? '',
    startDate: tournament?.startDate ?? todayIso,
  })
  const [games, setGames] = useState(() => existingGames.map((game) => ({ ...game, expectedDuration: game.expectedDuration ?? game.plannedMinutes ?? defaultGameMinutes })))
  const [isSaving, setIsSaving] = useState(false)

  function updateGame(index, field, value) {
    setGames((current) => current.map((game, gameIndex) => gameIndex === index ? { ...game, [field]: value } : game))
  }

  function addGame() {
    setGames((current) => [...current, {
      date: draft.startDate,
      expectedDuration: defaultGameMinutes,
      opponent: '',
      time: '12:00',
      venue: 'Neutral',
    }])
  }

  async function save() {
    if (!draft.name.trim()) return
    setIsSaving(true)
    await onSave({ ...draft, name: draft.name.trim() }, games.map((game) => ({
      association: draft.association,
      availability: 'Required max effort',
      date: game.date,
      environment: getEnvironmentForSurface(defaultSurface),
      expectedDuration: Number(game.expectedDuration),
      load: 'High',
      location: draft.location,
      note: draft.notes,
      opponent: game.opponent,
      plannedMinutes: Number(game.expectedDuration),
      surface: defaultSurface,
      time: game.time,
      title: competitionLabel,
      type: competitionLabel,
      venue: game.venue,
    })))
    setIsSaving(false)
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="event-modal tournament-modal glass-panel" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
        <div className="schedule-header">
          <SectionHeading eyebrow={mode === 'edit' ? 'Edit tournament' : 'Tournament'} title={mode === 'edit' ? 'Adjust your event weekend.' : 'Build your event weekend.'} />
          <button className="ghost-close" onClick={onClose} type="button">Close</button>
        </div>
        <div className="event-form-grid">
          <label className="compact-field">Tournament name<input autoFocus value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} placeholder="Summer Showcase" /></label>
          <Select label="Association" value={draft.association} options={['Personal', ...associations.map((association) => association.name)]} onChange={(value) => setDraft((current) => ({ ...current, association: value }))} />
          <label className="compact-field">Start date<input type="date" value={draft.startDate} onChange={(event) => setDraft((current) => ({ ...current, startDate: event.target.value }))} /></label>
          <label className="compact-field">End date<input min={draft.startDate} type="date" value={draft.endDate} onChange={(event) => setDraft((current) => ({ ...current, endDate: event.target.value }))} /></label>
          <LocationField onChange={(value) => setDraft((current) => ({ ...current, location: value }))} parentId="schedule-tournament-sheet" value={draft.location} />
        </div>
        <div className="tournament-games-header"><p className="eyebrow">Events</p><button className="secondary-button compact-action" onClick={addGame} type="button">Add {competitionLabel.toLowerCase()}</button></div>
        <div className="tournament-games-list">
          {games.map((game, index) => (
            <div className="tournament-game-fields" key={`${game.date}-${index}`}>
              <strong>{competitionLabel} {index + 1}</strong>
              <label>Date<input max={draft.endDate} min={draft.startDate} type="date" value={game.date} onChange={(event) => updateGame(index, 'date', event.target.value)} /></label>
              <label>Time<input type="time" value={game.time} onChange={(event) => updateGame(index, 'time', event.target.value)} /></label>
              <label>Opponent<input value={game.opponent} onChange={(event) => updateGame(index, 'opponent', event.target.value)} placeholder="Optional" /></label>
              <label>Expected minutes<input min="1" type="number" value={game.expectedDuration} onChange={(event) => updateGame(index, 'expectedDuration', event.target.value)} /></label>
              <label>Venue<select value={game.venue} onChange={(event) => updateGame(index, 'venue', event.target.value)}><option>Home</option><option>Away</option><option>Neutral</option></select></label>
              {games.length > 1 && <button className="remove-button compact-action" onClick={() => setGames((current) => current.filter((_, gameIndex) => gameIndex !== index))} type="button">Remove</button>}
            </div>
          ))}
        </div>
        <label className="compact-field"><span>Notes</span><textarea value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} /></label>
        <div className="tournament-modal-actions">
          {mode === 'edit' && <button className="remove-button" onClick={onDelete} type="button">Delete tournament</button>}
          <button className="primary-button" disabled={isSaving || !draft.name.trim()} onClick={save} type="button">{isSaving ? 'Saving tournament...' : mode === 'edit' ? 'Save tournament' : 'Create tournament'}</button>
        </div>
      </section>
    </div>
  )
}
