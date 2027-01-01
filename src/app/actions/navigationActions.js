import { isCheckInFor } from '../../utils/events'
import { checkInFromHistoryEntry, getFreshCheckInDefaults, getSharedSleepContext } from '../helpers/checkIn'

export function createNavigationActions(ctx) {
  const {
    activeView,
    currentTodayCheckInEvent,
    history,
    setActiveView,
    setCheckIn,
    setIsEditingToday,
    setSelectedCheckInEventId,
    todayIso,
  } = ctx

  function selectNavigationView(view) {
    if (view === 'Check-in' && activeView !== 'Check-in') {
      const event = currentTodayCheckInEvent
      const existingEntry = event
        ? history.find((entry) => isCheckInFor(entry, event))
        : null

      setSelectedCheckInEventId(event?.id ?? null)
      setIsEditingToday(false)
      setCheckIn(
        existingEntry
          ? checkInFromHistoryEntry(existingEntry, getFreshCheckInDefaults())
          : { ...getFreshCheckInDefaults(), ...getSharedSleepContext(history, todayIso) },
      )
    }

    setActiveView(view)
  }

  return {
    selectNavigationView,
  }
}
