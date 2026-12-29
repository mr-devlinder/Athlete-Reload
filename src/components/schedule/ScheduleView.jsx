import {
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfWeek,
  format,
  formatDistanceToNow,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns'
import { useMemo, useState } from 'react'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { getSportEventTypes, getSportSurfaces } from '../../data/sportProfiles'
import { compareEventsChronologically, getEventColorStyle, getEventSemanticType } from '../../domain/events/eventSemantics'
import { isTournamentSummaryVisible } from '../../domain/events/tournamentVisibility'
import { getCheckoutForEvent, getEventDisplayName, isAllDayEvent, isOtherActivityEvent } from '../../utils/events'
import { AppIcon } from '../ui/AppIcon'
import { DestinationCanvas, DestinationSection } from '../ui/layout/DestinationCanvas'
import { Dialog, Menu, Sheet } from '../ui/overlays/OverlayPrimitives'
import { AssociationsModal } from './AssociationsModal'
import { EventModal } from './EventModal'
import {
  buildCalendarExport,
  createRecurringEvents,
  emptyEvent,
  formatDisplayDate,
  formatTimeLabel,
  getActivityKindForType,
  getCalendarDays,
  getCheckInForEvent,
  getDefaultLoadForEvent,
  importanceFromAvailability,
  intensityFromLoad,
  isTournamentDate,
  today,
  todayIso,
  toIsoDate,
  weekDays,
  getEnvironmentForSurface,
} from './scheduleHelpers'
import { TournamentModal } from './TournamentModal'
import { describeScore } from '../../domain/readiness/scoreLabels'
import { readinessLine } from '../../app/helpers/chain'

export function ScheduleView({
  associations = [],
  athleteProfile,
  checkouts = [],
  checkIns = [],
  eventChain = new Map(),
  onAdd,
  onAddTournament,
  onUpdateTournament,
  onAddAssociation,
  onRenameAssociation,
  onRemoveAssociation,
  onRemove,
  onRemoveTournament,
  onUpdate,
  onboardingAssociation = 'Personal',
  isOnboardingEventCreation = false,
  schedule,
  tournaments = [],
}) {
  const [visibleMonth, setVisibleMonth] = useState(startOfMonth(today))
  const [selectedDate, setSelectedDate] = useState(todayIso)
  const [modalMode, setModalMode] = useState(null)
  const [draftEvent, setDraftEvent] = useState(emptyEvent)
  const [isAssociationsOpen, setIsAssociationsOpen] = useState(false)
  const [displayMode, setDisplayMode] = useState('week')
  const [isTournamentOpen, setIsTournamentOpen] = useState(false)
  const [tournamentModalMode, setTournamentModalMode] = useState('create')
  const [editingTournament, setEditingTournament] = useState(null)
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [isSavingEvent, setIsSavingEvent] = useState(false)
  const [pendingDeleteEvent, setPendingDeleteEvent] = useState(null)
  const isCompactPlanner = useMediaQuery('(max-width: 760px)')

  const days = useMemo(() => getCalendarDays(visibleMonth), [visibleMonth])
  const visibleWeek = useMemo(() => eachDayOfInterval({
    start: startOfWeek(parseISO(selectedDate), { weekStartsOn: 0 }),
    end: endOfWeek(parseISO(selectedDate), { weekStartsOn: 0 }),
  }), [selectedDate])
  const selectedEvents = schedule.filter((event) => event.date === selectedDate).sort(compareEventsChronologically)
  const selectedTournaments = tournaments.filter((tournament) => isTournamentDate(tournament, selectedDate))
  const activeTournamentSummaries = tournaments.filter(isTournamentSummaryVisible)
  const monthLabel = format(visibleMonth, 'MMMM yyyy')
  const upcomingRunway = useMemo(() => schedule
    .filter((event) => event.date >= todayIso)
    .slice()
    .sort(compareEventsChronologically), [schedule])
  const activeDisplayMode = isCompactPlanner ? 'agenda' : displayMode

  function runScheduleAction(action) {
    setIsActionsMenuOpen(false)
    action()
  }

  function showToday() {
    setVisibleMonth(startOfMonth(today))
    setSelectedDate(todayIso)
  }

  function openCreateModal(date = selectedDate) {
    const eventTypes = getSportEventTypes(athleteProfile?.sport)
    const type = eventTypes.find((item) => !['Recovery', 'Recovery Day', 'Rest Day'].includes(item)) ?? eventTypes[0]
    const surface = getSportSurfaces(athleteProfile?.sport)[0] ?? emptyEvent.surface
    setDraftEvent({
      ...emptyEvent,
      association: onboardingAssociation,
      date,
      id: `event-${Date.now()}`,
      environment: getEnvironmentForSurface(surface),
      surface,
      title: type,
      type,
    })
    setModalMode('create')
  }

  function openEditModal(event) {
    setDraftEvent(event)
    setModalMode('edit')
  }

  function openCreateTournament() {
    setEditingTournament(null)
    setTournamentModalMode('create')
    setIsTournamentOpen(true)
  }

  function openEditTournament(tournament) {
    setEditingTournament(tournament)
    setTournamentModalMode('edit')
    setIsTournamentOpen(true)
  }

  function closeModal() {
    setSaveError('')
    setModalMode(null)
  }

  function exportCalendar() {
    const ics = buildCalendarExport(schedule)
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'athlete-reload-schedule.ics'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  function updateDraft(field, value) {
    setDraftEvent((current) => {
      if (field === 'type') {
        const isAllDay = isAllDayEvent({ type: value })
        const isOtherActivity = value === 'Other activity'
        return {
          ...current,
          allDay: isAllDay,
          association: isOtherActivity ? 'None' : current.association === 'None' ? 'Personal' : current.association,
          availability: isAllDay ? 'Recovery' : current.availability,
          activityKind: getActivityKindForType(value),
          customActivityName: isOtherActivity ? current.customActivityName ?? '' : '',
          expectedDuration: isAllDay ? null : current.expectedDuration ?? 60,
          expectedIntensity: isAllDay ? 'low' : current.expectedIntensity ?? intensityFromLoad(getDefaultLoadForEvent(value)),
          load: getDefaultLoadForEvent(value),
          time: isAllDay ? '' : current.time,
          title: value,
          type: value,
        }
      }

      return {
        ...current,
        environment: field === 'surface' ? getEnvironmentForSurface(value) : current.environment,
        [field]: value,
      }
    })
  }

  async function saveDraft() {
    setSaveError('')
    setIsSavingEvent(true)
    const isAllDay = isAllDayEvent(draftEvent)
    const isOtherActivity = isOtherActivityEvent(draftEvent)
    const displayName = isOtherActivity ? draftEvent.customActivityName.trim() : draftEvent.type
    const event = {
      ...draftEvent,
      allDay: isAllDay,
      association: isOtherActivity ? 'None' : draftEvent.association,
      customActivityName: isOtherActivity ? draftEvent.customActivityName.trim() : '',
      environment: getEnvironmentForSurface(draftEvent.surface),
      expectedDuration: isAllDay ? null : Number(draftEvent.expectedDuration ?? 60),
      expectedIntensity: isAllDay ? 'low' : draftEvent.expectedIntensity ?? intensityFromLoad(draftEvent.load),
      importance: isAllDay ? 'normal' : draftEvent.importance ?? importanceFromAvailability(draftEvent.availability),
      load: draftEvent.load ?? getDefaultLoadForEvent(draftEvent.type),
      plannedMinutes: isAllDay ? undefined : Number(draftEvent.expectedDuration ?? 60),
      time: isAllDay ? '' : draftEvent.time,
      title: displayName,
      activityKind: isAllDay ? 'recovery' : draftEvent.activityKind ?? getActivityKindForType(draftEvent.type),
    }

    try {
      if (modalMode === 'edit') {
        if (!(await onUpdate(event.id, event))) throw new Error('update_failed')
      } else {
        const events = createRecurringEvents(event)

        for (const scheduledEvent of events) {
          const result = await onAdd(scheduledEvent)
          if (result !== true) throw result instanceof Error ? result : new Error('create_failed')
        }
      }

      setSelectedDate(event.date)
      closeModal()
    } catch (error) {
      console.error(error)
      setSaveError('The event could not be saved right now. Check your connection and try again.')
    } finally {
      setIsSavingEvent(false)
    }
  }

  async function duplicateDraft() {
    setSaveError('')
    setIsSavingEvent(true)
    try {
      const duplicate = {
        ...draftEvent,
        id: `event-${Date.now()}`,
        recurrenceRule: {},
        repeat: 'Does not repeat',
        repeatCount: 1,
        templateSourceId: null,
        title: isOtherActivityEvent(draftEvent) ? draftEvent.customActivityName.trim() : draftEvent.type,
      }
      if (!(await onAdd(duplicate))) throw new Error('duplicate_failed')
      closeModal()
    } catch (error) {
      console.error(error)
      setSaveError('Could not duplicate this event. Your original event was not changed.')
    } finally {
      setIsSavingEvent(false)
    }
  }

  return (
    <DestinationCanvas id="schedule" title="Schedule">
      <DestinationSection className="schedule-view" destinationId="schedule" id="upcoming" label="Upcoming schedule">
      <div className="schedule-header">
        <div className="schedule-header-tools">
          {!isCompactPlanner && <div className="schedule-view-switch" role="tablist" aria-label="Schedule view">
            <button aria-selected={displayMode === 'calendar'} className={displayMode === 'calendar' ? 'active' : ''} onClick={() => setDisplayMode('calendar')} role="tab" type="button">Calendar</button>
            <button aria-selected={displayMode === 'week'} className={displayMode === 'week' ? 'active' : ''} onClick={() => setDisplayMode('week')} role="tab" type="button">Week</button>
          </div>}
          <div className="schedule-actions">
            <Menu className="schedule-action-menu" label="Schedule actions" onOpenChange={setIsActionsMenuOpen} open={isActionsMenuOpen} placement="bottom-end" trigger={<button aria-haspopup="menu" aria-label="More schedule actions" className="secondary-button schedule-more-button" type="button"><AppIcon name="more" size={22} /></button>}>
              <p className="overlay-menu-label">Schedule tools</p>
              <button onClick={() => runScheduleAction(() => setIsAssociationsOpen(true))} role="menuitem" type="button">
                <span className="overlay-menu-icon"><AppIcon name="sessions" size={18} /></span>
                <span><strong>Associations</strong><small>Manage teams and programs</small></span>
                <AppIcon name="arrow" size={16} />
              </button>
              <button onClick={() => runScheduleAction(openCreateTournament)} role="menuitem" type="button">
                <span className="overlay-menu-icon"><AppIcon name="calendar" size={18} /></span>
                <span><strong>New tournament</strong><small>Build a multi-event block</small></span>
                <AppIcon name="arrow" size={16} />
              </button>
              <button onClick={() => runScheduleAction(exportCalendar)} role="menuitem" type="button">
                <span className="overlay-menu-icon"><AppIcon name="report" size={18} /></span>
                <span><strong>Export calendar</strong><small>Download the current schedule</small></span>
                <AppIcon name="arrow" size={16} />
              </button>
            </Menu>
            <button data-tour="add-event" className="primary-button" onClick={() => openCreateModal()} type="button">Add event</button>
          </div>
        </div>
      </div>

      {activeDisplayMode !== 'agenda' && <section className="schedule-runway" aria-label="Training runway">
        <header><h2>{upcomingRunway.length ? 'Upcoming events' : 'Your runway is open'}</h2></header>
        {upcomingRunway.length ? <div className="schedule-runway-list">{upcomingRunway.slice(0, 3).map((event, index) => <ScheduleRunwayCard readiness={eventChain.get(event.id)} checkIn={getCheckInForEvent(checkIns, event.id)} checkout={getCheckoutForEvent(checkouts, event.id)} event={event} index={index} key={event.id} onOpen={openEditModal} />)}</div> : <button className="schedule-runway-empty" onClick={() => openCreateModal()} type="button"><AppIcon name="plus" size={20} /><span><strong>Add your next event</strong><small>Practice, competition, recovery, or rest day</small></span><AppIcon name="arrow" size={18} /></button>}
      </section>}

      {activeTournamentSummaries.length > 0 && (
        <section className="tournament-summary-list" aria-label="Scheduled tournaments">
          {activeTournamentSummaries.map((tournament) => {
            const games = schedule.filter((event) => event.tournamentId === tournament.id)
            const completed = games.map((game) => getCheckoutForEvent(checkouts, game.id)).filter(Boolean)
            const minutes = completed.reduce((total, checkout) => total + Number(checkout.actualMinutes ?? 0), 0)
            const load = completed.reduce((total, checkout) => total + Number(checkout.actualMinutes ?? 0) * Number(checkout.difficulty ?? 0), 0)
            const nextGame = games
              .filter((game) => new Date(`${game.date}T${game.time || '23:59'}`).getTime() > Date.now())
              .sort(compareEventsChronologically)[0]

            return (
              <article className="tournament-summary" key={tournament.id}>
                <div>
                  <p className="eyebrow">Tournament</p>
                  <strong>{tournament.name}</strong>
                  <span>{formatDisplayDate(tournament.startDate)} - {formatDisplayDate(tournament.endDate)} · {games.length} game{games.length === 1 ? '' : 's'}</span>
                  {nextGame && <span className="tournament-next-game">Next game {formatDistanceToNow(new Date(`${nextGame.date}T${nextGame.time || '23:59'}`), { addSuffix: true })}</span>}
                </div>
                <div className="tournament-summary-metrics">
                  <span><b>{minutes}</b> min played</span>
                  <span><b>{load}</b> load logged</span>
                </div>
                <button className="remove-button compact-action" onClick={() => onRemoveTournament?.(tournament.id)} type="button">Remove</button>
              </article>
            )
          })}
        </section>
      )}
      </DestinationSection>

      <DestinationSection className="schedule-view" destinationId="schedule" id="planner" label="Calendar and timeline planner">
      {activeDisplayMode === 'agenda' ? <section className="schedule-agenda" aria-label="Upcoming agenda">
        <h2 className="section-title">Upcoming</h2>
        {upcomingRunway.length ? <div className="schedule-agenda-list">{upcomingRunway.slice(0, 12).map((event, index) => <ScheduleRunwayCard readiness={eventChain.get(event.id)} checkIn={getCheckInForEvent(checkIns, event.id)} checkout={getCheckoutForEvent(checkouts, event.id)} event={event} index={index} key={event.id} onOpen={openEditModal} />)}</div> : <p className="empty-day">No upcoming events yet.</p>}
      </section> : activeDisplayMode === 'calendar' ? <div className="calendar-shell">
        <section className="month-calendar">
          <div className="calendar-title">
            <strong>{monthLabel}</strong>
          </div>

          <div className="calendar-controls" aria-label="Calendar month controls">
            <button
              className="ghost-close"
              onClick={() => setVisibleMonth((current) => subMonths(current, 1))}
              type="button"
            >
              Previous
            </button>
            <button className="ghost-close" onClick={showToday} type="button">
              Today
            </button>
            <button
              className="ghost-close"
              onClick={() => setVisibleMonth((current) => addMonths(current, 1))}
              type="button"
            >
              Next
            </button>
          </div>

          <div className="weekday-row">
            {weekDays.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="month-grid">
            {days.map((day) => {
              const events = schedule.filter((event) => event.date === day.iso)
              const dayTournaments = tournaments.filter((tournament) => isTournamentDate(tournament, day.iso))
              const isSelected = selectedDate === day.iso

              return (
                <div
                  aria-label={`Open ${dayTournaments.length ? dayTournaments[0].name : 'calendar day'}`}
                  className={`calendar-day ${day.inMonth ? '' : 'muted'} ${isSelected ? 'selected' : ''}`}
                  key={day.iso}
                  onClick={() => {
                    setSelectedDate(day.iso)
                    setVisibleMonth(startOfMonth(parseISO(day.iso)))
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setSelectedDate(day.iso)
                      setVisibleMonth(startOfMonth(parseISO(day.iso)))
                    }
                  }}
                  role="button"
                  tabIndex="0"
                >
                  <span>{day.dayNumber}</span>
                  <div className="day-events">
                    {dayTournaments.map((tournament) => (
                      <button className="tournament-calendar-chip" key={`tournament-${tournament.id}`} onClick={(event) => { event.stopPropagation(); openEditTournament(tournament) }} type="button">
                        {tournament.name}
                      </button>
                    ))}
                    {events.sort(compareEventsChronologically).slice(0, Math.max(0, 2 - dayTournaments.length)).map((event) => (
                      <small className={`semantic-event semantic-${getEventSemanticType(event)}${isAllDayEvent(event) ? ' rest-day' : ''}`} key={event.id} style={getEventColorStyle(event)}>
                        {getEventDisplayName(event)}{event.allDay ? ' · All day' : ''}
                      </small>
                    ))}
                    {events.length + dayTournaments.length > 2 && <small>+{events.length + dayTournaments.length - 2} more</small>}
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <aside className="day-detail">
          <p className="eyebrow">{formatDisplayDate(selectedDate)}</p>
          <h3>Day plan</h3>

          {selectedEvents.length === 0 && selectedTournaments.length === 0 ? (
            <div className="empty-day">
              <p>No training events yet.</p>
              <button
                className="secondary-button"
                onClick={() => openCreateModal(selectedDate)}
                type="button"
              >
                Add event
              </button>
            </div>
          ) : (
            <div className="event-list">
              {selectedTournaments.map((tournament) => (
                <article className="event-card tournament-day-card" key={`day-tournament-${tournament.id}`}>
                  <span className="load tournament">Tournament</span>
                  <h4>{tournament.name}</h4>
                  <p>{formatDisplayDate(tournament.startDate)} - {formatDisplayDate(tournament.endDate)}</p>
                  {tournament.location && <p>{tournament.location}</p>}
                </article>
              ))}
              {selectedEvents.map((event) => {
                const checkout = getCheckoutForEvent(checkouts, event.id)
                const checkIn = getCheckInForEvent(checkIns, event.id)

                return (
                  <article className={`event-card semantic-event semantic-${getEventSemanticType(event)}${isAllDayEvent(event) ? ' rest-day-event' : ''}`} key={event.id} style={getEventColorStyle(event)}>
                    <span className={`load ${event.load.toLowerCase()}`}>
                      {event.association || 'Personal'}
                    </span>
                    <h4>{getEventDisplayName(event)}</h4>
                  <p>
                    {event.association || 'Personal'}
                    {event.allDay ? ' · All day' : event.time ? ` at ${formatTimeLabel(event.time)}` : ''}
                  </p>
                    {checkout && (
                      <p>
                        Actual: {checkout.actualMinutes} min, {checkout.difficulty}/10 difficulty
                      </p>
                    )}
                    <EventReadiness readiness={eventChain.get(event.id)} />
                    {checkIn && !eventChain.get(event.id)?.plan && (
                      <p>
                        Check-in: {describeScore(checkIn)}
                      </p>
                    )}
                    {event.note && <p>{event.note}</p>}
                    {(event.opponent || event.venue) && <p>{event.opponent ? `vs ${event.opponent}` : ''}{event.opponent && event.venue ? ' · ' : ''}{event.venue}</p>}
                    <EventActions event={event} onEdit={openEditModal} onRemove={onRemove} />
                  </article>
                )
              })}
            </div>
          )}
        </aside>
      </div> : (
        <section className="schedule-week-reference">
          <header className="schedule-week-reference__header">
            <div><span>Next seven days</span><strong>{format(visibleWeek[0], 'MMM d')} — {format(visibleWeek[visibleWeek.length - 1], 'MMM d')}</strong></div>
            <div className="calendar-controls" aria-label="Calendar week controls">
              <button className="ghost-close" onClick={() => setSelectedDate(toIsoDate(subWeeks(parseISO(selectedDate), 1)))} type="button">Previous</button>
              <button className="ghost-close" onClick={() => setSelectedDate(todayIso)} type="button">Today</button>
              <button className="ghost-close" onClick={() => setSelectedDate(toIsoDate(addWeeks(parseISO(selectedDate), 1)))} type="button">Next</button>
            </div>
          </header>
          <div className="schedule-week-reference__layout">
            <div className="schedule-week-agenda" aria-label="Seven day agenda">
              {visibleWeek.map((day) => {
                const iso = toIsoDate(day)
                const events = schedule.filter((event) => event.date === iso).slice().sort(compareEventsChronologically)
                return <article className={selectedDate === iso ? 'selected' : ''} key={iso}>
                  <button className="schedule-week-date" onClick={() => setSelectedDate(iso)} type="button"><span>{format(day,'EEE')}</span><strong>{format(day,'d')}</strong></button>
                  <div className="schedule-week-events">{events.length ? events.map((event) => <button className={`semantic-${getEventSemanticType(event)}`} key={event.id} onClick={() => { setSelectedDate(iso); openEditModal(event) }} style={getEventColorStyle(event)} type="button"><span>{event.allDay ? 'All day' : event.time ? formatTimeLabel(event.time) : 'TBA'}</span><strong>{getEventDisplayName(event)}</strong><small>{event.association || 'Personal'}</small><EventReadiness readiness={eventChain.get(event.id)} /></button>) : <button className="schedule-week-empty" onClick={() => openCreateModal(iso)} type="button">Open day · Add event</button>}</div>
                  <button aria-label={`Add event on ${format(day,'MMMM d')}`} className="schedule-week-add" onClick={() => openCreateModal(iso)} type="button"><AppIcon name="plus" size={17} /></button>
                </article>
              })}
            </div>
            <aside className="schedule-week-detail">
              <span>{formatDisplayDate(selectedDate)}</span><h3>{selectedEvents.length ? getEventDisplayName(selectedEvents[0]) : 'Open training day'}</h3>
              {selectedEvents.length ? selectedEvents.map((event) => <button className="schedule-week-detail__event" key={event.id} onClick={() => openEditModal(event)} type="button"><span>{event.allDay ? 'All day' : event.time ? formatTimeLabel(event.time) : 'Time TBA'}</span><strong>{event.association || 'Personal'}</strong><p>{event.note || event.venue || `${event.load || 'Medium'} demand`}</p><EventReadiness readiness={eventChain.get(event.id)} /><AppIcon name="arrow" size={18} /></button>) : <p>No event is planned yet. Keep it open or add a session when the plan is ready.</p>}
              <button className="primary-button" onClick={() => openCreateModal(selectedDate)} type="button">Add event</button>
            </aside>
          </div>
        </section>
      )}

      {modalMode && <Sheet className="schedule-overlay-sheet schedule-event-overlay-sheet" id="schedule-event-sheet" onClose={closeModal} open title={modalMode === 'edit' ? 'Edit event' : 'Add event'}>
        <EventModal
          athleteProfile={athleteProfile}
          associations={associations}
          draftEvent={draftEvent}
          error={saveError}
          isSaving={isSavingEvent}
          mode={modalMode}
          isOnboardingEventCreation={isOnboardingEventCreation && modalMode === 'create'}
          onClose={closeModal}
          onDelete={() => setPendingDeleteEvent(draftEvent)}
          onDuplicate={duplicateDraft}
          onSave={saveDraft}
          onUpdate={updateDraft}
        />
      </Sheet>}

      {pendingDeleteEvent && <Dialog className="schedule-delete-confirmation" onClose={() => setPendingDeleteEvent(null)} open title="Delete event?">
        <div className="schedule-delete-confirmation__content">
          <p><strong>{getEventDisplayName(pendingDeleteEvent)}</strong> will be removed from your schedule. This can’t be undone.</p>
          <div className="schedule-delete-confirmation__actions">
            <button className="secondary-button" onClick={() => setPendingDeleteEvent(null)} type="button">Cancel</button>
            <button className="remove-button" onClick={async () => {
              await onRemove(pendingDeleteEvent.id)
              setPendingDeleteEvent(null)
              closeModal()
            }} type="button">Delete event</button>
          </div>
        </div>
      </Dialog>}

      {isAssociationsOpen && <Dialog className="schedule-overlay-dialog" onClose={() => setIsAssociationsOpen(false)} open title="Associations">
        <AssociationsModal
          associations={associations}
          onAdd={onAddAssociation}
          onClose={() => setIsAssociationsOpen(false)}
          onRemove={onRemoveAssociation}
          onRename={onRenameAssociation}
        />
      </Dialog>}
      {isTournamentOpen && <Sheet className="schedule-overlay-sheet" id="schedule-tournament-sheet" onClose={() => setIsTournamentOpen(false)} open title={tournamentModalMode === 'edit' ? 'Edit tournament' : 'Create tournament'}>
        <TournamentModal
          associations={associations}
          athleteProfile={athleteProfile}
          existingGames={editingTournament ? schedule.filter((event) => event.tournamentId === editingTournament.id) : []}
          mode={tournamentModalMode}
          tournament={editingTournament}
          onClose={() => setIsTournamentOpen(false)}
          onDelete={async () => {
            if (editingTournament && window.confirm(`Delete ${editingTournament.name}? This also removes its scheduled games and related check-ins.`)) {
              await onRemoveTournament?.(editingTournament.id)
            }
            setIsTournamentOpen(false)
          }}
          onSave={async (tournament, games) => {
            const saved = tournamentModalMode === 'edit'
              ? await onUpdateTournament?.(tournament, games)
              : await onAddTournament?.(tournament, games)
            if (saved) setIsTournamentOpen(false)
          }}
        />
      </Sheet>}
      </DestinationSection>
    </DestinationCanvas>
  )
}

function ScheduleRunwayCard({ checkIn, checkout, event, index, onOpen, readiness }) {
  const status = checkout ? 'Completed' : checkIn ? 'Checked in' : 'Upcoming'
  return <button className={`schedule-runway-card semantic-${getEventSemanticType(event)}`} onClick={() => onOpen(event)} style={getEventColorStyle(event)} type="button">
    <span className="schedule-runway-index">{String(index + 1).padStart(2, '0')}</span>
    <time dateTime={`${event.date}${event.time ? `T${event.time}` : ''}`}><strong>{format(parseISO(event.date), 'EEE')}</strong><b>{format(parseISO(event.date), 'd')}</b><small>{event.allDay ? 'All day' : event.time ? formatTimeLabel(event.time) : 'Time TBA'}</small></time>
    <span className="schedule-runway-event"><small>{event.association || 'Personal'} · {event.load || 'Medium'} demand</small><strong>{getEventDisplayName(event)}</strong><em>{event.venue || event.location || event.note || 'Event details ready to edit'}</em><EventReadiness readiness={readiness} /></span>
    <span className={`schedule-runway-status ${status.toLowerCase().replace(' ', '-')}`}><i />{status}</span>
    <AppIcon name="arrow" size={18} />
  </button>
}

function EventReadiness({ readiness }) {
  const line = readinessLine(readiness)
  if (!line && !readiness?.turnaround) return null
  return <span className="event-readiness">
    {line && <b className={readiness.plan.tone}>{line}</b>}
    {readiness.turnaround && <span>{readiness.turnaround}</span>}
  </span>
}

function EventActions({ event, onEdit, onRemove }) {
  const [isOpen, setIsOpen] = useState(false)

  function run(action) {
    setIsOpen(false)
    action()
  }

  return (
    <div className="event-actions">
      <Menu className="event-action-menu" label={`Actions for ${getEventDisplayName(event)}`} onOpenChange={setIsOpen} open={isOpen} placement="bottom-end" trigger={<button aria-label={`Actions for ${getEventDisplayName(event)}`} className="event-actions__trigger app-icon-button" type="button"><AppIcon name="more" size={19} /></button>}>
        <p className="overlay-menu-label">Event options</p>
        <button onClick={() => run(() => onEdit(event))} role="menuitem" type="button">
          <span className="overlay-menu-icon"><AppIcon name="calendar" size={18} /></span>
          <span><strong>Edit event</strong><small>Update timing and demand</small></span>
        </button>
        <button className="overlay-menu-danger" onClick={() => run(() => onRemove(event.id))} role="menuitem" type="button">
          <span className="overlay-menu-icon"><AppIcon name="close" size={18} /></span>
          <span><strong>Remove event</strong><small>Delete it from this schedule</small></span>
        </button>
      </Menu>
    </div>
  )
}
