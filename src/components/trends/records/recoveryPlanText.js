export function formatRecoveryPlanType(value) {
  if (!value) return 'Recovery routine'
  return String(value).split('-').map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`).join(' ')
}

export function formatRecoveryCue(value) {
  const text = String(value ?? '').trim().replace(/\s+/g, ' ')
  if (!text) return ''
  const sentence = `${text.charAt(0).toUpperCase()}${text.slice(1)}`
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`
}

export function getRecoveryRoutineAreas(routine) {
  const areas = [...new Set(routine?.exercises?.map((exercise) => exercise.area).filter(Boolean) ?? [])]
  return areas.join(', ') || 'Full body'
}

export function getRecoveryRoutineEquipment(routine) {
  const equipment = [...new Set(routine?.exercises?.map((exercise) => exercise.equipment).filter((item) => item && item.toLowerCase() !== 'none') ?? [])]
  return equipment.join(', ') || 'None'
}
