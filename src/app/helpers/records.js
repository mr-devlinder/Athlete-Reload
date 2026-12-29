export function hasRecoveryPlan(plan) {
  return Boolean(plan && (
    plan.recordType === 'recovery_plan'
    || plan.generationSource === 'ai'
    || ['personalized', 'gemini', 'openrouter'].includes(plan._source)
  ))
}

export function getLatestRecord(records) {
  const time = (item) => new Date(item.createdAt ?? `${item.date}T12:00:00`).getTime() || 0
  return records.reduce((latest, item) => (!latest || time(item) > time(latest) ? item : latest), null)
}

export function withoutNotes(value) {
  if (Array.isArray(value)) return value.map(withoutNotes)
  if (!value || typeof value !== 'object') return value

  const { note: _note, notes: _notes, ...rest } = value
  return rest
}
