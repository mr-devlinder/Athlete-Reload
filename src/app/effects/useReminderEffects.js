import { useEffect } from 'react'
import { showReminder } from '../../lib/reminders'
import { eventTitle, theEvent, whenIs } from '../../domain/voice/words'
import { isCheckInFor, isEventActionable } from '../../utils/events'
import { getTodayIso } from '../helpers/schedule'

export function useReminderEffects(ctx) {
  const { checkouts, history, privacyPreferences, schedule, sentReminderKeysRef } = ctx

  useEffect(() => {
    if (!privacyPreferences.remindersEnabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') return undefined

    function notifyDueActions() {
      const now = new Date()
      const nowTime = now.getTime()
      const today = getTodayIso()

      schedule.forEach((event) => {
        if (event.date !== today) return
        if (!isEventActionable(event)) return

        const eventTime = new Date(`${event.date}T${event.time || (event.allDay ? '18:00' : '23:59')}`).getTime()
        const checkIn = history.find((entry) => isCheckInFor(entry, event))
        const checkout = checkouts.find((entry) => entry.eventId === event.id)
        const key = eventTime > nowTime ? `checkin-${event.id}` : `checkout-${event.id}`

        if (sentReminderKeysRef.current.has(key)) return

        if (eventTime > nowTime && eventTime - nowTime <= 3 * 60 * 60 * 1000 && !checkIn) {
          showReminder(`${eventTitle(event)} is ${whenIs(eventTime, now)}. How are you feeling?`, key)
          sentReminderKeysRef.current.add(key)
        }

        if (eventTime <= nowTime && checkIn && !checkout) {
          showReminder(`How did ${theEvent(event)} go? Check out when you have a minute.`, key)
          sentReminderKeysRef.current.add(key)
        }
      })

    }

    notifyDueActions()
    const interval = window.setInterval(notifyDueActions, 60_000)
    return () => window.clearInterval(interval)
  }, [checkouts, history, privacyPreferences.remindersEnabled, schedule, sentReminderKeysRef])
}
