// Android browsers define Notification but throw when a page constructs one.
// Reminders are optional, so a refusal must never take the app down.
export function showReminder(body, tag, NotificationClass = globalThis.Notification) {
  if (!NotificationClass || NotificationClass.permission !== 'granted') return false
  try {
    new NotificationClass('Athlete Reload', { body, tag })
    return true
  } catch {
    return false
  }
}
