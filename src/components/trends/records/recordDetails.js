import { bodyPainAreas } from '../../../data/bodyPainMap'

export function getReadinessBand(score) {
  if (Number(score) >= 75) return 'readiness-green'
  if (Number(score) >= 50) return 'readiness-yellow'
  return 'readiness-red'
}

export function findSavedRecoveryRoutine(savedRoutines, plan, sourceCheckoutId) {
  if (sourceCheckoutId) return savedRoutines.find((routine) => routine.sourceCheckoutId === sourceCheckoutId)
  const signature = getRecoveryRoutineSignature(plan)
  return savedRoutines.find((routine) => getRecoveryRoutineSignature(routine.routine) === signature)
}

function getRecoveryRoutineSignature(plan) {
  const routine = plan?.routine ?? plan
  const exercises = routine?.exercises?.map((exercise) => `${exercise.name}|${exercise.side ?? ''}|${exercise.durationSeconds ?? exercise.reps ?? ''}`) ?? []
  return `${routine?.title ?? ''}::${exercises.join('::')}`
}

export function formatHistoryDate(entry) {
  if (!entry.date) return entry.day

  return new Date(`${entry.date}T12:00:00`).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
  })
}

export function formatCheckoutDate(entry) {
  return new Date(`${entry.date}T12:00:00`).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
  })
}

function valueWithUnit(value, unit) {
  if (value === undefined || value === null) return undefined
  return `${value}${unit}`
}

export function getCheckoutDetailSections(entry) {
  const sessionLoad = entry.sessionLoad ?? Number(entry.actualMinutes ?? 0) * Number(entry.difficulty ?? 0)

  return [
    {
      title: 'Session completed',
      items: presentItems([
        ['Event', entry.title],
        ['Date', formatCheckoutDate(entry)],
        ['Participation', entry.participation ?? entry.completionLevel],
        ['Actual duration', valueWithUnit(entry.actualMinutes, ' min')],
        ['Session effort', valueWithUnit(entry.difficulty, '/10')],
        ['Session load', `${sessionLoad} units`],
        ['Session content', entry.sessionContent?.length ? entry.sessionContent.join(', ') : undefined],
      ]),
    },
    {
      title: 'Physical response',
      items: presentItems([
        ['Fatigue after event', valueWithUnit(entry.postFatigue, '/5')],
        ['Soreness after event', valueWithUnit(entry.postSoreness, '/5')],
        ['Existing pain', entry.painChange],
        ['New pain or discomfort', yesNo(entry.newPain)],
        ['Cramping', yesNo(entry.cramping)],
        ['Symptoms', entry.heatSymptoms?.length ? entry.heatSymptoms.join(', ') : undefined],
        ['Movement or performance changed', yesNo(entry.movementChanged)],
      ]),
    },
    {
      title: 'Performance and focus',
      items: presentItems([
        ['Performance compared with normal', entry.performanceRating],
        ['Mental focus', valueWithUnit(entry.mentalFocus, '/5')],
        ['Motivation', valueWithUnit(entry.motivation, '/5')],
        ['Fatigue affected decisions or technique', yesNo(entry.fatigueAffectedTechnique)],
      ]),
    },
  ].filter((section) => section.items.length > 0)
}

export function getPainDetailSections(entry) {
  const painMapSections = bodyPainAreas
    .map((area) => {
      const severity = Number(entry.painMap?.[area.id] ?? 0)
      if (severity <= 0) return null

      return {
        title: area.label,
        items: getPainItems(entry, severity, area.id),
      }
    })
    .filter(Boolean)

  if (painMapSections.length > 0) {
    return painMapSections
  }

  if (Number(entry.pain ?? 0) <= 0) {
    return []
  }

  return [
    {
      title: entry.location ?? 'Pain area',
      items: getPainItems(entry, entry.pain),
    },
  ]
}

function getPainItems(entry, score, areaId) {
  const details = areaId ? entry.painDetails?.[areaId] ?? {} : {}

  return presentItems([
    ['Pain level', valueWithUnit(score, '/10')],
    ['Injury type', details.injuryType ?? entry.injuryType],
    ['Pain type', details.painType ?? entry.painType],
    ['When it occurs', details.hurtsWhen ?? entry.hurtsWhen],
    ['Change since last session', details.painTrend ?? entry.painTrend],
    ['Affected movement', details.affectedMovement ?? entry.affectedMovement],
  ])
}

function presentItems(items) {
  return items.filter(([, value]) => value !== undefined && value !== null && value !== '')
}

function yesNo(value) {
  if (value === undefined || value === null) return undefined

  return value ? 'Yes' : 'No'
}
