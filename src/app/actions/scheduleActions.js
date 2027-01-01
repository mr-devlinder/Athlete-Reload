import { getActivityDemandProfile } from '../../domain/activityDemands'
import {
  createAssociation,
  createEventTemplate,
  createScheduleEvent,
  deleteAssociation,
  deleteEventTemplate,
  deleteScheduleEvent,
  deleteTournamentWithGames,
  saveTournamentWithGames,
  updateAssociation,
  updateScheduleEvent,
} from '../../repositories'
import { describeEventChange } from '../../domain/voice/updates'
import { getDefaultLoad, parseEventDateTime } from '../../utils/events'
import { getFreshCheckInDefaults } from '../helpers/checkIn'

export function createScheduleActions(ctx) {
  const {
    associations,
    athleteProfile,
    checkoutEvent,
    checkouts,
    eventTemplates,
    history,
    isSupabaseSession,
    onboardingTour,
    painReports,
    schedule,
    selectedCheckInEventId,
    setActiveView,
    setAssociations,
    setCheckIn,
    setCheckoutEvent,
    setCheckouts,
    setDataStatus,
    setEventTemplates,
    setHistory,
    setIsEditingToday,
    setOnboardingTour,
    setPainReports,
    setSchedule,
    setSelectedCheckInEventId,
    setTournaments,
  } = ctx

  async function addScheduleItem(event) {
    const eventToSave = {
      ...event,
      activityKey: event.activityKey || athleteProfile?.sport || 'Other',
      athleteId: athleteProfile?.athleteId ?? null,
      demandSnapshot: getActivityDemandProfile({ sport: event.activityKey || athleteProfile?.sport || 'Other', event }),
      load: event.load ?? getDefaultLoad(event.type, event.eventSubtype),
    }

    if (isSupabaseSession) {
      try {
        const savedEvent = await createScheduleEvent(eventToSave)
        setSchedule((current) => [...current, savedEvent])
        setDataStatus('synced')
        if (onboardingTour === 'schedule') {
          setActiveView('Today')
          setOnboardingTour('today')
        }
        return true
      } catch (error) {
        console.error(error)
        setDataStatus('error')
        return error
      }
    }

    setSchedule((current) => [...current, eventToSave])
    if (onboardingTour === 'schedule') {
      setActiveView('Today')
      setOnboardingTour('today')
    }
    return true
  }

  // Cancels one or more events together, so the day changes once. A null time puts them back.
  async function cancelEvents(ids, canceledAt, cancelReason = '') {
    const events = schedule.filter((item) => ids.includes(item.id)).map((item) => ({ ...item, canceledAt, cancelReason }))
    const next = schedule.map((item) => events.find((event) => event.id === item.id) ?? item)
    try {
      const saved = isSupabaseSession ? await Promise.all(events.map((event) => updateScheduleEvent(event.id, event))) : events
      setSchedule((current) => current.map((item) => saved.find((event) => event.id === item.id) ?? item))
      if (isSupabaseSession) setDataStatus('synced')
      const [first] = events
      ctx.noteUpdate({ schedule: next }, describeEventChange(schedule.find((item) => item.id === first.id), first), { always: true, undo: canceledAt ? ids : null })
      return true
    } catch (error) {
      console.error(error)
      setDataStatus('error')
      return false
    }
  }

  async function updateScheduleItem(id, updates) {
    const previousEvent = schedule.find((item) => item.id === id)
    const updatedEvent = { ...previousEvent, ...updates }
    const noteChange = () => ctx.noteUpdate({ schedule: schedule.map((item) => (item.id === id ? updatedEvent : item)) }, describeEventChange(previousEvent, updatedEvent, parseEventDateTime(updatedEvent), new Date()))
    const contextualUpdates = {
      ...updates,
      activityKey: updatedEvent.activityKey || athleteProfile?.sport || 'Other',
      demandSnapshot: getActivityDemandProfile({ sport: updatedEvent.activityKey || athleteProfile?.sport || 'Other', event: updatedEvent }),
    }
    setSchedule((current) =>
      current.map((item) => (item.id === id ? { ...item, ...contextualUpdates } : item)),
    )

    if (!isSupabaseSession) {
      noteChange()
      return true
    }

    try {
      const savedEvent = await updateScheduleEvent(id, contextualUpdates)
      setSchedule((current) => current.map((item) => item.id === id ? savedEvent : item))
      setDataStatus('synced')
      noteChange()
      return true
    } catch (error) {
      console.error(error)
      if (previousEvent) setSchedule((current) => current.map((item) => item.id === id ? previousEvent : item))
      setDataStatus('error')
      return false
    }
  }

  async function removeScheduleItem(id) {
    const removedEvent = schedule.find((item) => item.id === id)
    const relatedCheckIns = history.filter((entry) => entry.eventId === id)
    const relatedCheckouts = checkouts.filter((checkout) => checkout.eventId === id)
    const relatedSourceIds = new Set([
      ...relatedCheckIns.map((entry) => entry.id),
      ...relatedCheckouts.map((checkout) => checkout.id),
    ].filter(Boolean))
    const removedPainReports = painReports.filter((report) => relatedSourceIds.has(report.sourceId))

    setSchedule((current) => current.filter((item) => item.id !== id))
    setHistory((current) => current.filter((entry) => entry.eventId !== id))
    setCheckouts((current) => current.filter((checkout) => checkout.eventId !== id))
    setPainReports((current) =>
      current.filter((report) => !relatedSourceIds.has(report.sourceId)),
    )

    if (selectedCheckInEventId === id) {
      setSelectedCheckInEventId(null)
      setCheckIn(getFreshCheckInDefaults())
      setIsEditingToday(false)
    }

    if (checkoutEvent?.id === id) {
      setCheckoutEvent(null)
    }

    if (!isSupabaseSession) {
      return
    }

    try {
      await deleteScheduleEvent(id)
      setDataStatus('synced')
    } catch (error) {
      console.error(error)
      setSchedule((current) => [...current, removedEvent].filter(Boolean))
      setHistory((current) => [...relatedCheckIns, ...current])
      setCheckouts((current) => [...relatedCheckouts, ...current])
      setPainReports((current) => [...removedPainReports, ...current])
      setDataStatus('error')
    }
  }

  async function addTournament(tournamentDraft, games) {
    const localTournament = {
      ...tournamentDraft,
      id: tournamentDraft.id ?? `tournament-${Date.now()}`,
    }

    if (!isSupabaseSession) {
      const localGames = games.map((game, index) => ({
        ...game,
        id: game.id ?? `tournament-game-${Date.now()}-${index}`,
        tournamentId: localTournament.id,
      }))
      setTournaments((current) => [...current, localTournament])
      setSchedule((current) => [...current, ...localGames])
      return true
    }

    try {
      const saved = await saveTournamentWithGames(
        { ...localTournament, id: undefined },
        games.map((game) => ({
          ...game,
          tournamentId: null,
        })),
      )
      setTournaments((current) => [...current, saved.tournament])
      setSchedule((current) => [...current, ...saved.games])
      return true
    } catch (error) {
      console.error(error)
      setDataStatus('error')
      return false
    }
  }

  async function editTournament(tournamentDraft, games) {
    const updatedTournament = { ...tournamentDraft, id: tournamentDraft.id }
    if (!isSupabaseSession) {
      setSchedule((current) => [
        ...current.filter((event) => event.tournamentId !== tournamentDraft.id),
        ...games.map((game) => ({ ...game, tournamentId: tournamentDraft.id })),
      ])
      setTournaments((current) => current.map((item) => item.id === updatedTournament.id ? updatedTournament : item))
      return true
    }

    try {
      const saved = await saveTournamentWithGames(updatedTournament, games.map((game) => ({
        ...game,
        tournamentId: tournamentDraft.id,
      })))
      setSchedule((current) => [
        ...current.filter((event) => event.tournamentId !== tournamentDraft.id),
        ...saved.games,
      ])
      setTournaments((current) => current.map((item) => item.id === saved.tournament.id ? saved.tournament : item))
      return true
    } catch (error) {
      console.error(error)
      setDataStatus('error')
      return false
    }
  }

  async function removeTournament(tournamentId) {
    const games = schedule.filter((event) => event.tournamentId === tournamentId)
    if (!isSupabaseSession) {
      setSchedule((current) => current.filter((event) => event.tournamentId !== tournamentId))
      setTournaments((current) => current.filter((tournament) => tournament.id !== tournamentId))
      return
    }

    try {
      await deleteTournamentWithGames(tournamentId)
      const relatedSourceIds = new Set([
        ...history.filter((entry) => games.some((game) => game.id === entry.eventId)).map((entry) => entry.id),
        ...checkouts.filter((entry) => games.some((game) => game.id === entry.eventId)).map((entry) => entry.id),
      ])
      setSchedule((current) => current.filter((event) => event.tournamentId !== tournamentId))
      setHistory((current) => current.filter((entry) => !games.some((game) => game.id === entry.eventId)))
      setCheckouts((current) => current.filter((entry) => !games.some((game) => game.id === entry.eventId)))
      setPainReports((current) => current.filter((report) => !relatedSourceIds.has(report.sourceId)))
      setTournaments((current) => current.filter((tournament) => tournament.id !== tournamentId))
    } catch (error) {
      console.error(error)
      setDataStatus('error')
    }
  }

  async function addAssociation(name) {
    const trimmedName = name.trim()

    if (!trimmedName) return
    if (associations.some((item) => item.name.toLowerCase() === trimmedName.toLowerCase())) return

    if (isSupabaseSession) {
      try {
        const savedAssociation = await createAssociation(trimmedName)
        setAssociations((current) => [...current, savedAssociation])
      } catch (error) {
        console.error(error)
        setDataStatus('error')
      }
      return
    }

    setAssociations((current) => [
      ...current,
      { id: `association-${Date.now()}`, name: trimmedName },
    ])
  }

  async function renameAssociation(id, name) {
    const trimmedName = name.trim()
    const previousAssociations = associations

    if (!trimmedName) return

    setAssociations((current) =>
      current.map((association) =>
        association.id === id ? { ...association, name: trimmedName } : association,
      ),
    )

    if (!isSupabaseSession) return

    try {
      await updateAssociation(id, trimmedName)
    } catch (error) {
      console.error(error)
      setAssociations(previousAssociations)
      setDataStatus('error')
    }
  }

  async function removeAssociation(id) {
    const association = associations.find((item) => item.id === id)
    const previousAssociations = associations
    const previousSchedule = schedule

    setAssociations((current) => current.filter((item) => item.id !== id))

    if (association) {
      setSchedule((current) =>
        current.map((event) =>
          event.association === association.name ? { ...event, association: '' } : event,
        ),
      )
    }

    if (!isSupabaseSession) return

    try {
      await deleteAssociation(id)
    } catch (error) {
      console.error(error)
      setAssociations(previousAssociations)
      setSchedule(previousSchedule)
      setDataStatus('error')
    }
  }

  async function saveEventTemplate(name, template) {
    const cleanName = name.trim()
    if (!cleanName) return false

    const templateToSave = {
      ...template,
      date: undefined,
      id: undefined,
      recurrenceRule: {},
      repeat: 'Does not repeat',
      repeatCount: 1,
      templateSourceId: undefined,
    }

    if (!isSupabaseSession) {
      setEventTemplates((current) => [{ id: `template-${Date.now()}`, name: cleanName, template: templateToSave }, ...current])
      return true
    }

    try {
      const savedTemplate = await createEventTemplate({ athleteId: athleteProfile?.athleteId, name: cleanName, template: templateToSave })
      setEventTemplates((current) => [savedTemplate, ...current])
      setDataStatus('synced')
      return true
    } catch (error) {
      console.error(error)
      setDataStatus('error')
      return false
    }
  }

  async function removeEventTemplate(id) {
    const previousTemplates = eventTemplates
    setEventTemplates((current) => current.filter((template) => template.id !== id))
    if (!isSupabaseSession) return true

    try {
      await deleteEventTemplate(id)
      return true
    } catch (error) {
      console.error(error)
      setEventTemplates(previousTemplates)
      setDataStatus('error')
      return false
    }
  }

  return {
    addScheduleItem,
    cancelEvents,
    updateScheduleItem,
    removeScheduleItem,
    addTournament,
    editTournament,
    removeTournament,
    addAssociation,
    renameAssociation,
    removeAssociation,
    saveEventTemplate,
    removeEventTemplate,
  }
}
