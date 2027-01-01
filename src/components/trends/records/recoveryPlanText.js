export function formatRecoveryPlanType(value) {
  if (!value) return 'Recovery routine'
  return String(value).split(/[-_]/).map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`).join(' ')
}

export function formatRecoveryCue(value) {
  const text = String(value ?? '').trim().replace(/\s+/g, ' ')
  if (!text) return ''
  const sentence = `${text.charAt(0).toUpperCase()}${text.slice(1)}`
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`
}

// Older routines named a body area on each exercise, in one of two places.
export function getRecoveryRoutineAreas(routine) {
  const areas = [...new Set((routine?.exercises ?? []).map((exercise) => exercise.area ?? exercise.bodyRegion).filter(Boolean))]
  return areas.join(', ') || 'Whole body'
}

const equipmentNames = { bench_or_chair: 'Bench or chair', resistance_band: 'Band' }
export function getRecoveryRoutineEquipment(routine) {
  const items = [...new Set((routine?.exercises ?? []).flatMap((exercise) => exercise.equipment ?? []).filter((item) => item && item.toLowerCase() !== 'none'))]
  return items.map((item) => equipmentNames[item] ?? item).join(', ') || 'None'
}
