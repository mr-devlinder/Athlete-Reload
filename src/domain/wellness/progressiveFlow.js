// A later event on the same day shares the same night's sleep, so reuse that answer.
export function getSleepAlreadyLogged(history = [], event, checkIn = {}) {
  if (!event?.date || isAnswered(checkIn.sleep) || isAnswered(checkIn.sleepQuality)) return {}
  const earlier = history.find((entry) => entry.date === event.date && entry.eventId !== event.id && isAnswered(entry.sleep))
  return earlier ? { sleep: earlier.sleep, sleepQuality: earlier.sleepQuality ?? null } : {}
}

export function getCheckInFlowState(checkIn = {}) {
  const coreFields = ['energy', 'fatigue', 'soreness', 'stress']
  const missing = coreFields.filter((field) => !isAnswered(checkIn[field]))
  if (typeof checkIn.painConcern !== 'boolean') missing.push('painConcern')
  if (typeof checkIn.symptomConcern !== 'boolean') missing.push('symptomConcern')
  const painfulAreas = Object.entries(checkIn.painMap ?? {}).filter(([, value]) => Number(value) > 0)
  if (checkIn.painConcern && painfulAreas.length === 0) missing.push('painLocation')
  if (checkIn.painConcern) {
    painfulAreas.forEach(([area]) => {
      const details = checkIn.painDetails?.[area] ?? {}
      if (!hasText(details.painType ?? checkIn.painType)) missing.push(`painDetails.${area}.painType`)
      if (!hasText(details.hurtsWhen ?? checkIn.hurtsWhen)) missing.push(`painDetails.${area}.hurtsWhen`)
      if (!hasText(details.painTrend ?? checkIn.painTrend)) missing.push(`painDetails.${area}.painTrend`)
      if (!hasText(details.movementEffect)) missing.push(`painDetails.${area}.movementEffect`)
    })
  }
  if (checkIn.symptomConcern && !(Number(checkIn.illnessSymptoms) > 0)) missing.push('symptomImpact')
  return { complete: missing.length === 0, missing, nextPrompt: getNextPrompt(missing[0]) }
}

export function getCheckoutFlowState(checkout = {}, schema = {}) {
  const missing = []
  if (!checkout.participation) missing.push('participation')
  if (checkout.participation !== 'Did not participate' && !isAnswered(checkout.actualMinutes)) missing.push('actualMinutes')
  if (schema.showRpe !== false && checkout.participation && checkout.participation !== 'Did not participate' && !isAnswered(checkout.difficulty)) missing.push('difficulty')
  if (['Partial', 'Modified', 'Stopped early', 'Did not participate'].includes(checkout.participation) && !String(checkout.completionReason ?? '').trim()) missing.push('completionReason')
  if (!isAnswered(checkout.postFatigue)) missing.push('postFatigue')
  if (!isAnswered(checkout.postSoreness)) missing.push('postSoreness')
  if (typeof checkout.painConcern !== 'boolean') missing.push('painConcern')
  if (typeof checkout.symptomConcern !== 'boolean') missing.push('symptomConcern')
  const painfulAreas = Object.entries(checkout.painMap ?? {}).filter(([, value]) => Number(value) > 0)
  if (checkout.painConcern && painfulAreas.length === 0) missing.push('painLocation')
  if (checkout.painConcern) {
    painfulAreas.forEach(([area]) => {
      const details = checkout.painDetails?.[area] ?? {}
      if (!hasText(details.painType ?? checkout.painType)) missing.push(`painDetails.${area}.painType`)
      if (!hasText(details.hurtsWhen ?? checkout.hurtsWhen)) missing.push(`painDetails.${area}.hurtsWhen`)
      if (!hasText(details.painTrend ?? checkout.painTrend)) missing.push(`painDetails.${area}.painTrend`)
      if (!hasText(details.movementEffect)) missing.push(`painDetails.${area}.movementEffect`)
    })
  }
  if (checkout.symptomConcern && !(checkout.heatSymptoms?.length > 0)) missing.push('symptoms')
  if (!checkout.performanceRating) missing.push('performanceRating')
  if (schema.showSessionContent && checkout.participation && checkout.participation !== 'Did not participate' && !(checkout.sessionContent?.length > 0)) missing.push('sessionContent')
  if (checkout.participation !== 'Did not participate' && schema.showHydration && !checkout.hydrationDuring) missing.push('hydrationDuring')
  if (checkout.participation !== 'Did not participate' && schema.showFuel && !checkout.fuelDuring) missing.push('fuelDuring')
  return { complete: missing.length === 0, missing }
}

function isAnswered(value) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
}

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function getNextPrompt(field = '') {
  if (!field) return ''
  if (field.startsWith('painDetails.')) return 'Finish the four required details for each selected pain area.'
  return {
    energy: 'Rate your energy.',
    fatigue: 'Rate your fatigue.',
    soreness: 'Rate your soreness.',
    stress: 'Rate your stress.',
    painConcern: 'Answer the pain or injury question.',
    painLocation: 'Select at least one current pain area.',
    symptomConcern: 'Answer the unusual symptom question.',
    symptomImpact: 'Rate how much the current symptoms affect you.',
  }[field] ?? 'Complete the next required answer above.'
}
