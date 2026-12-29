export function toTimeInputValue(value) {
  if (!value) return ''
  if (/^\d{2}:\d{2}$/.test(value)) return value

  const parsed = new Date(`2000-01-01 ${value}`)

  if (Number.isNaN(parsed.getTime())) return ''

  return `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`
}

export function getTimeParts(value) {
  const timeValue = toTimeInputValue(value) || '18:00'
  const [hourText, minuteText] = timeValue.split(':')
  const hour = Number(hourText)
  const period = hour >= 12 ? 'PM' : 'AM'
  const displayHour = String(hour % 12 || 12)

  return {
    hour: displayHour,
    minute: minuteText,
    period,
  }
}

export function toStoredTime({ hour, minute, period }) {
  let storedHour = Number(hour)

  if (period === 'PM' && storedHour !== 12) storedHour += 12
  if (period === 'AM' && storedHour === 12) storedHour = 0

  return `${String(storedHour).padStart(2, '0')}:${minute}`
}
