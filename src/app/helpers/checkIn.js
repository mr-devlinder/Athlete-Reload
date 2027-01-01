import { checkInDefaults } from '../../data/appData'
import { getPrimaryPainArea, normalizePainMapScale } from '../../data/bodyPainMap'

export function normalizeFivePointValue(value, fallback = 1) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)

  if (!Number.isFinite(number)) return fallback

  return Math.max(0, Math.min(5, Math.round(number)))
}

export function normalizeCheckInScales(checkIn) {
  return {
    ...checkIn,
    energy: normalizeFivePointValue(checkIn.energy, null),
    expectedDifficulty: checkIn.expectedDifficulty == null ? null : Math.max(1, Math.min(10, Math.round(Number(checkIn.expectedDifficulty)))),
    fatigue: normalizeFivePointValue(checkIn.fatigue, null),
    legHeaviness: normalizeFivePointValue(checkIn.legHeaviness, null),
    sleep: checkIn.sleep == null ? null : Math.max(3, Math.min(10, Number(checkIn.sleep))),
    illnessSymptoms: normalizeIllnessValue(checkIn.illnessSymptoms),
    ready: normalizeFivePointValue(checkIn.ready, null),
    sleepQuality: normalizeFivePointValue(checkIn.sleepQuality, null),
    soreness: normalizeFivePointValue(checkIn.soreness, null),
    stress: normalizeStressValue(checkIn.stress),
    painMap: normalizePainMapScale(checkIn.painMap, checkIn.pain),
  }
}

function normalizeStressValue(value) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number.parseInt(String(value), 10)
  if (!Number.isFinite(parsed)) return 0
  return Math.max(0, Math.min(5, String(value).includes('Low') ? parsed - 1 : parsed))
}

function normalizeIllnessValue(value) {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number') return Math.max(0, Math.min(5, value))
  const normalized = String(value ?? '').toLowerCase()
  if (normalized === 'none') return 0
  if (normalized === 'mild') return 2
  if (normalized === 'significant' || normalized === 'unwell') return 5
  return Math.max(0, Math.min(5, Number.parseInt(normalized, 10) || 0))
}

export function applyPainMapToCheckIn(checkIn) {
  const primaryArea = getPrimaryPainArea(checkIn.painMap)
  const severity = primaryArea?.severity ?? 0
  const pain = severity > 0 ? Math.max(1, Math.min(10, Math.round(severity))) : 0
  const primaryDetails = pain > 0 ? checkIn.painDetails?.[primaryArea?.id] ?? {} : {}

  return normalizeCheckInScales({
    ...checkIn,
    affectedMovement: pain > 0 ? primaryDetails.affectedMovement ?? checkIn.affectedMovement : null,
    hurtsWhen: pain > 0 ? primaryDetails.hurtsWhen ?? checkIn.hurtsWhen : null,
    injuryType: pain > 0 ? primaryDetails.injuryType ?? checkIn.injuryType : null,
    location: pain > 0 ? primaryArea.recommendationLocation : null,
    pain,
    painDetails: pain > 0 ? checkIn.painDetails : {},
    painTrend: pain > 0 ? primaryDetails.painTrend ?? checkIn.painTrend : null,
    painType: pain > 0 ? primaryDetails.painType ?? checkIn.painType : null,
  })
}

export function checkInFromHistoryEntry(entry, fallback) {
  if (!entry) return fallback

  return normalizeCheckInScales({
    ...fallback,
    energy: entry.energy,
    expectedDifficulty: entry.expectedDifficulty,
    fatigue: entry.fatigue,
    hurtsWhen: entry.hurtsWhen,
    hydration: entry.hydration,
    hydrationMl: entry.hydrationMl ?? 0,
    injuryType: entry.injuryType,
    legHeaviness: entry.legHeaviness,
    location: entry.location,
    notes: entry.note ?? '',
    pain: entry.pain,
    painConcern: Number(entry.pain) > 0 || Object.values(entry.painMap ?? {}).some((value) => Number(value) > 0),
    painDetails: entry.painDetails ?? {},
    painMap: entry.painMap ?? fallback.painMap,
    painType: entry.painType,
    painTrend: entry.painTrend,
    ready: entry.ready,
    sleep: entry.sleep,
    sleepQuality: entry.sleepQuality,
    soreness: entry.soreness,
    soreArea: entry.soreArea,
    stress: entry.stress,
  })
}

function getComparableCheckIn(checkIn) {
  return {
    checkInType: checkIn.checkInType ?? 'pre_event',
    energy: Number(checkIn.energy),
    eventDate: checkIn.eventDate ?? checkIn.date ?? '',
    eventId: checkIn.eventId ?? null,
    eventTime: checkIn.eventTime ?? '',
    eventTitle: checkIn.eventTitle ?? '',
    fatigue: Number(checkIn.fatigue),
    hurtsWhen: checkIn.hurtsWhen ?? '',
    hydration: checkIn.hydration ?? '',
    hydrationMl: Number(checkIn.hydrationMl ?? 0),
    illnessSymptoms: Number(checkIn.illnessSymptoms ?? 0),
    injuryType: checkIn.injuryType ?? '',
    legHeaviness: Number(checkIn.legHeaviness ?? 0),
    location: checkIn.location ?? '',
    notes: checkIn.notes ?? checkIn.note ?? '',
    pain: Number(checkIn.pain ?? 0),
    painMap: checkIn.painMap ?? null,
    painType: checkIn.painType ?? '',
    plannedIntensity: checkIn.plannedIntensity ?? '',
    expectedDifficulty: Number(checkIn.expectedDifficulty ?? 5),
    ready: Number(checkIn.ready),
    session: checkIn.session ?? '',
    sleep: Number(checkIn.sleep),
    sleepQuality: Number(checkIn.sleepQuality ?? 5),
    soreness: Number(checkIn.soreness),
    soreArea: checkIn.soreArea ?? '',
    stress: Number(checkIn.stress ?? 0),
    yesterdayLoad: checkIn.yesterdayLoad ?? '',
  }
}

function getComparableHistoryEntry(entry) {
  if (!entry) return null

  return getComparableCheckIn({
    ...entry,
    checkInType: entry.checkInType ?? 'pre_event',
    eventDate: entry.date,
    eventTitle: entry.eventTitle ?? entry.session,
    notes: entry.note ?? '',
    plannedIntensity: entry.plannedIntensity ?? entry.session,
  })
}

export function areCheckInsEquivalent(current, previous) {
  const currentComparable = getComparableCheckIn(current)
  const previousComparable = getComparableHistoryEntry(previous)

  if (!previousComparable) return false

  if (!previousComparable.painMap) {
    currentComparable.painMap = null
  }

  return JSON.stringify(currentComparable) === JSON.stringify(previousComparable)
}

export function getFreshCheckInDefaults() {
  return {
    ...checkInDefaults,
    painMap: { ...checkInDefaults.painMap },
  }
}

export function normalizePainAreaName(value) {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

export function getSharedSleepContext(history, date) {
  const firstCheckIn = history
    .filter((entry) => (entry.checkInType ?? 'pre_event') === 'pre_event' && entry.date === date)
    .sort((a, b) => String(a.eventTime ?? '').localeCompare(String(b.eventTime ?? '')))[0]

  return firstCheckIn
    ? { sleep: firstCheckIn.sleep, sleepQuality: firstCheckIn.sleepQuality }
    : {}
}
