export const recordFilters = [
  ['all', 'All'],
  ['check-in', 'Check-Ins'],
  ['checkout', 'Checkouts'],
  ['recovery-plan', 'Recovery Plans'],
  ['mobility-routine', 'Mobility Routines'],
]

export function getRecordFilterLabel(filter) {
  return recordFilters.find(([value]) => value === filter)?.[1] ?? 'Records'
}

export function getRecordEmptyTitle(filter) {
  const label = filter === 'all' ? 'records' : getRecordFilterLabel(filter).toLowerCase()
  return `No ${label} available within the selected timeframe.`
}
