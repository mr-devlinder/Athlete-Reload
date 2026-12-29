import { useEffect } from 'react'
import { showReminder } from '../../lib/reminders'
import { isEventActionable } from '../../utils/events'
import { getTodayIso } from '../helpers/schedule'

export function useReminderEffects(ctx) {
  const { checkouts, history, privacyPreferences, recoveryPlans, schedule, sentReminderKeysRef } = ctx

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
        const checkIn = history.find((entry) => entry.eventId === event.id)
        const checkout = checkouts.find((entry) => entry.eventId === event.id)
        const key = eventTime > nowTime ? `checkin-${event.id}` : `checkout-${event.id}`

        if (sentReminderKeysRef.current.has(key)) return

        if (eventTime > nowTime && eventTime - nowTime <= 3 * 60 * 60 * 1000 && !checkIn) {
          showReminder(`Check in before ${event.type}.`, key)
          sentReminderKeysRef.current.add(key)
        }

        if (eventTime <= nowTime && checkIn && !checkout) {
          showReminder(`Log your ${event.type} checkout when you are ready.`, key)
          sentReminderKeysRef.current.add(key)
        }
      })

      checkouts.forEach((checkout) => {
        if (checkout.date !== today || recoveryPlans.some((plan) => plan.sourceCheckoutId === checkout.id)) return

        const key = `recovery-${checkout.id}`
        if (sentReminderKeysRef.current.has(key)) return

        showReminder(`Build a recovery plan from your ${checkout.title ?? 'completed session'} checkout.`, key)
        sentReminderKeysRef.current.add(key)
      })
    }

    notifyDueActions()
    const interval = window.setInterval(notifyDueActions, 60_000)
    return () => window.clearInterval(interval)
  }, [checkouts, history, privacyPreferences.remindersEnabled, recoveryPlans, schedule, sentReminderKeysRef])
}
