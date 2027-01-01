import { formatDistanceToNow } from 'date-fns'
import { useMemo, useState } from 'react'
import { getAthleteSports, getEventSport, getEventTypes, getSport, getUsualMinutes, OTHER_ACTIVITY } from '../../data/sports'
import { compareEventsChronologically } from '../../domain/events/eventSemantics'
import { isTournamentSummaryVisible } from '../../domain/events/tournamentVisibility'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { getCheckoutForEvent, getDefaultLoad, isAllDayEvent, isBigGame, isEventActionable } from '../../utils/events'
import { AppIcon } from '../ui/AppIcon'
import { DestinationCanvas, DestinationSection } from '../ui/layout/DestinationCanvas'
import { Dialog, Menu, Sheet } from '../ui/overlays/OverlayPrimitives'
import { EventCard } from './EventCard'
import { EventDetails } from './EventDetails'
import { EventForm } from './EventForm'
import { MonthCalendar } from './MonthCalendar'
import {
  buildCalendarExport,
  createRecurringEvents,
  emptyEvent,
  eventName,
  formatDisplayDate,
  getActivityKindForType,
  getCheckInForEvent,
  getEnvironmentForSurface,
  intensityFromLoad,
  isTournamentDate,
  loadFromIntensity,
  todayIso,
} from './scheduleHelpers'
import { TeamsPanel } from './TeamsPanel'
import { TournamentModal } from './TournamentModal'
import { WeekPlanner } from './WeekPlanner'

export function ScheduleView({
  associations: teams = [],
  athleteProfile,
  checkouts = [],
  checkIns = [],
  eventChain = new Map(),
  onAdd,
  onAddTournament,
  onCancel,
  onUpdateTournament,
  onAddAssociation: onAddTeam,
  onRenameAssociation: onRenameTeam,
  onRemoveAssociation: onRemoveTeam,
  onRemove,
  onRemoveTournament,
  onUpdate,
  onboardingAssociation: onboardingTeam = '',
  schedule: savedSchedule,
  tournaments = [],
}) {
  const [selectedDate, setSelectedDate] = useState(todayIso)
  const [mode, setMode] = useState(null)
  const [draft, setDraft] = useState(emptyEvent)
  const [isTeamsOpen, setIsTeamsOpen] = useState(false)
  const [display, setDisplay] = useState('days')
  const [tournamentSheet, setTournamentSheet] = useState(null)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const isPhone = useMediaQuery('(max-width: 760px)')
  const unitSystem = athleteProfile?.unitSystem

  // A day with nothing on it is a day off, so planned ones no longer need showing.
  const schedule = useMemo(() => savedSchedule.filter((event) => !isAllDayEvent(event) || event.date < todayIso), [savedSchedule])
  const upcoming = useMemo(() => schedule.filter((event) => event.date >= todayIso).sort(compareEventsChronologically), [schedule])
  const selectedEvents = schedule.filter((event) => event.date === selectedDate).sort(compareEventsChronologically)
  const selectedTournaments = tournaments.filter((tournament) => isTournamentDate(tournament, selectedDate))
  const openEvent = mode === 'view' ? savedSchedule.find((event) => event.id === draft.id) : null

  function choose(action) {
    setIsMenuOpen(false)
    action()
  }

  function close() {
    setError('')
    setMode(null)
  }

  function startEvent(date = selectedDate) {
    const activityKey = getAthleteSports(athleteProfile)[0] ?? 'Other'
    const type = getEventTypes(activityKey)[0]
    setDraft({ ...emptyEvent, ...defaultsFor(type, activityKey), activityKey, association: onboardingTeam || (teams.length === 1 ? teams[0].name : ''), date, id: `event-${Date.now()}`, type })
    setMode('create')
  }

  function view(event) {
    setDraft(event)
    setMode('view')
  }

  function updateDraft(field, value) {
    setDraft((current) => {
      const next = { ...current, [field]: value }
      if (field === 'activityKey') {
        next.type = getEventTypes(value)[0]
        next.surface = ''
      }
      const sport = getEventSport(next, athleteProfile)
      if (field === 'type' || field === 'activityKey') Object.assign(next, { eventSubtype: '', opponent: '', sportWorkload: {}, venue: '' }, defaultsFor(next.type, sport))
      // The effort follows the kind until it's chosen by hand.
      if (field === 'eventSubtype') Object.assign(next, effortFor(next.type, value))
      if (field === 'expectedIntensity') next.load = loadFromIntensity(value)
      return next
    })
  }

  async function run(action, message) {
    setError('')
    setIsSaving(true)
    try {
      await action()
      return true
    } catch (failure) {
      console.error(failure)
      setError(message)
      return false
    } finally {
      setIsSaving(false)
    }
  }

  async function add(event) {
    const result = await onAdd(event)
    if (result !== true) throw result instanceof Error ? result : new Error('create_failed')
  }

  function save() {
    return run(async () => {
      const minutes = Number(draft.expectedDuration) || 60
      const team = draft.association?.trim() ?? ''
      const event = {
        ...draft,
        activityKind: getActivityKindForType(draft.type),
        association: team,
        customActivityName: draft.type === OTHER_ACTIVITY ? draft.customActivityName.trim() : '',
        environment: getEnvironmentForSurface(draft.surface),
        expectedDuration: minutes,
        importance: isBigGame(draft) ? 'priority' : 'normal',
        plannedMinutes: minutes,
        title: draft.type === OTHER_ACTIVITY ? draft.customActivityName.trim() : draft.type,
      }
      if (team && !teams.some((item) => item.name.toLowerCase() === team.toLowerCase())) await onAddTeam(team)
      if (mode === 'edit') {
        if (!(await onUpdate(event.id, event))) throw new Error('update_failed')
      } else {
        for (const item of createRecurringEvents(event)) await add(item)
      }
      setSelectedDate(event.date)
      close()
    }, 'That didn’t save. Check your connection and try again.')
  }

  const copy = () => run(async () => {
    await add({ ...draft, canceledAt: null, cancelReason: '', id: `event-${Date.now()}`, recurrenceRule: {}, repeat: 'Does not repeat', repeatCount: 1, templateSourceId: null })
    close()
  }, 'The copy didn’t save. Your event hasn’t changed.')

  const cancel = (ids, canceledAt, reason) => run(async () => {
    if (!(await onCancel(ids, canceledAt, reason))) throw new Error('cancel_failed')
    close()
  }, 'That didn’t save. Check your connection and try again.')

  function exportCalendar() {
    const url = URL.createObjectURL(new Blob([buildCalendarExport(schedule)], { type: 'text/calendar;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'athlete-reload-schedule.ics'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const card = (event, showDate = true) => (
    <EventCard checkIn={getCheckInForEvent(checkIns, event.id)} checkout={getCheckoutForEvent(checkouts, event.id)} event={event} key={event.id} onOpen={view} readiness={eventChain.get(event.id)} showDate={showDate} unitSystem={unitSystem} />
  )

  const day = (
    <>
      <h3>{formatDisplayDate(selectedDate)}</h3>
      {selectedTournaments.map((tournament) => <button className="event-row-tournament" key={tournament.id} onClick={() => setTournamentSheet({ tournament })} type="button">{tournament.name}</button>)}
      {selectedEvents.map((event) => card(event, false))}
      {!selectedEvents.length && !selectedTournaments.length && <p className="empty-note">Nothing planned.</p>}
      <button className="secondary-button" onClick={() => startEvent(selectedDate)} type="button">Add event</button>
    </>
  )

  return (
    <DestinationCanvas id="schedule" title="Schedule">
      <DestinationSection className="schedule-view" destinationId="schedule" id="upcoming" label="Schedule">
        <div className="schedule-header">
          <div className="schedule-header-tools">
            <div aria-label="Schedule view" className="schedule-view-switch" role="group">
              {[['days', isPhone ? 'List' : 'Week'], ['month', 'Month']].map(([value, label]) => <button aria-pressed={display === value} className={display === value ? 'active' : ''} key={value} onClick={() => setDisplay(value)} type="button">{label}</button>)}
            </div>
            <div className="schedule-actions">
              <Menu className="schedule-action-menu" label="Schedule actions" onOpenChange={setIsMenuOpen} open={isMenuOpen} placement="bottom-end" trigger={<button aria-haspopup="menu" aria-label="More schedule actions" className="secondary-button schedule-more-button" type="button"><AppIcon name="more" size={22} /></button>}>
                <button onClick={() => choose(() => setIsTeamsOpen(true))} role="menuitem" type="button"><span className="overlay-menu-icon"><AppIcon name="sessions" size={18} /></span><strong>Teams</strong></button>
                <button onClick={() => choose(() => setTournamentSheet({}))} role="menuitem" type="button"><span className="overlay-menu-icon"><AppIcon name="calendar" size={18} /></span><strong>New tournament</strong></button>
                <button onClick={() => choose(exportCalendar)} role="menuitem" type="button"><span className="overlay-menu-icon"><AppIcon name="report" size={18} /></span><strong>Export calendar</strong></button>
              </Menu>
              <button className="primary-button" data-tour="add-event" onClick={() => startEvent()} type="button">Add event</button>
            </div>
          </div>
        </div>

        {tournaments.filter(isTournamentSummaryVisible).map((tournament) => <TournamentSummary checkouts={checkouts} games={schedule.filter((event) => event.tournamentId === tournament.id)} key={tournament.id} onOpen={() => setTournamentSheet({ tournament })} tournament={tournament} />)}

        {display === 'month'
          ? <MonthCalendar onOpenTournament={(tournament) => setTournamentSheet({ tournament })} onSelect={setSelectedDate} schedule={schedule} selectedDate={selectedDate} tournaments={tournaments}>{day}</MonthCalendar>
          : isPhone
            ? <div className="event-rows">{upcoming.length ? upcoming.slice(0, 20).map((event) => card(event)) : <p className="empty-note">Nothing coming up.</p>}</div>
            : <WeekPlanner eventChain={eventChain} onAdd={startEvent} onOpen={view} onSelect={setSelectedDate} schedule={schedule} selectedDate={selectedDate} unitSystem={unitSystem}>{day}</WeekPlanner>}

        {openEvent && (
          <Sheet className="schedule-overlay-sheet event-sheet" id="schedule-event-sheet" onClose={close} open title={eventName(openEvent)}>
            <EventDetails
              checkout={getCheckoutForEvent(checkouts, openEvent.id)}
              event={openEvent}
              isSaving={isSaving}
              laterToday={schedule.filter((event) => event.date === openEvent.date && event.id !== openEvent.id && isEventActionable(event) && event.time > openEvent.time && !getCheckoutForEvent(checkouts, event.id))}
              onCancel={(reason, also) => cancel([openEvent.id, ...also], new Date().toISOString(), reason)}
              onDelete={async () => { await onRemove(openEvent.id); close() }}
              onEdit={() => { setDraft(openEvent); setMode('edit') }}
              onRestore={() => cancel([openEvent.id], null, '')}
              readiness={eventChain.get(openEvent.id)}
              unitSystem={unitSystem}
            />
            {error && <p className="form-error" role="alert">{error}</p>}
          </Sheet>
        )}
        {['create', 'edit'].includes(mode) && (
          <Sheet className="schedule-overlay-sheet event-sheet" id="schedule-event-sheet" onClose={close} open title={mode === 'edit' ? 'Edit event' : 'Add event'}>
            <EventForm athleteProfile={athleteProfile} error={error} event={draft} isSaving={isSaving} mode={mode} onDuplicate={copy} onSave={save} onUpdate={updateDraft} schedule={savedSchedule} teams={teams} />
          </Sheet>
        )}
        {isTeamsOpen && <Dialog className="schedule-overlay-dialog" onClose={() => setIsTeamsOpen(false)} open title="Teams"><TeamsPanel onAdd={onAddTeam} onRemove={onRemoveTeam} onRename={onRenameTeam} teams={teams} /></Dialog>}
        {tournamentSheet && (
          <Sheet className="schedule-overlay-sheet" id="schedule-tournament-sheet" onClose={() => setTournamentSheet(null)} open title={tournamentSheet.tournament ? 'Edit tournament' : 'New tournament'}>
            <TournamentModal
              athleteProfile={athleteProfile}
              existingGames={tournamentSheet.tournament ? savedSchedule.filter((event) => event.tournamentId === tournamentSheet.tournament.id) : []}
              onDelete={async () => { await onRemoveTournament?.(tournamentSheet.tournament.id); setTournamentSheet(null) }}
              onSave={async (tournament, games) => {
                const saved = await (tournamentSheet.tournament ? onUpdateTournament : onAddTournament)?.(tournament, games)
                if (saved) setTournamentSheet(null)
                return saved
              }}
              schedule={savedSchedule}
              teams={teams}
              tournament={tournamentSheet.tournament}
            />
          </Sheet>
        )}
      </DestinationSection>
    </DestinationCanvas>
  )
}

function effortFor(type, kind) {
  const load = getDefaultLoad(type, kind)
  return { expectedIntensity: intensityFromLoad(load), load }
}

const defaultsFor = (type, sport) => ({ ...effortFor(type, ''), expectedDuration: getUsualMinutes(sport, type), ...(getSport(sport).surfaces.length ? {} : { surface: '' }) })

function TournamentSummary({ checkouts, games, onOpen, tournament }) {
  const minutes = games.reduce((total, game) => total + Number(getCheckoutForEvent(checkouts, game.id)?.actualMinutes ?? 0), 0)
  const startOf = (game) => new Date(`${game.date}T${game.time || '23:59'}`)
  const next = games.filter((game) => isEventActionable(game) && startOf(game) > new Date()).sort(compareEventsChronologically)[0]
  return (
    <button className="tournament-row" onClick={onOpen} type="button">
      <strong>{tournament.name}</strong>
      <span>{[
        `${formatDisplayDate(tournament.startDate)} – ${formatDisplayDate(tournament.endDate)}`,
        next && `next one ${formatDistanceToNow(startOf(next), { addSuffix: true })}`,
        minutes > 0 && `${minutes} minutes played`,
      ].filter(Boolean).join(' · ')}</span>
      <AppIcon name="arrow" size={18} />
    </button>
  )
}
