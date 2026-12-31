const severeSymptoms = new Set(['Dizziness', 'Headache', 'Unusual shortness of breath', 'Chest pain', 'Fainted'])

export function evaluateSafety(report = {}) {
  const pain = Math.max(Number(report.pain ?? 0), ...Object.values(report.painMap ?? {}).map(Number), 0)
  const painDetails = [
    { injuryType: report.injuryType, painType: report.painType, hurtsWhen: report.hurtsWhen, movementEffect: report.movementEffect, painTrend: report.painTrend },
    ...Object.values(report.painDetails ?? {}),
  ]
  const findings = []
  const add = (id, severity, message) => findings.push({ id, severity, message })

  if (pain >= 8) add('severe-pain', 'stop', 'Pain this bad needs to be looked at before you train.')
  if (painDetails.some((detail) => ['Concussion concern', 'Bone stress'].includes(detail?.injuryType))) add('injury-concern', 'stop', 'A possible concussion or bone injury needs to be checked by a professional.')
  if (painDetails.some((detail) => ['Numbness', 'Tingling', 'Headache / dizziness'].includes(detail?.painType))) add('neurological-symptom', 'stop', 'Get numbness, tingling, headache or dizziness checked right away.')
  if (painDetails.some((detail) => detail?.hurtsWhen === 'Breathing')) add('breathing-pain', 'stop', 'Pain when you breathe needs to be checked first.')
  if (painDetails.some((detail) => detail?.movementEffect === 'I cannot perform the movement')) add('unable-to-perform', 'stop', 'Get checked if you can’t do the movement normally.')
  if (painDetails.some((detail) => detail?.movementEffect === 'Limits how I move' && detail?.painTrend === 'Worsening')) add('worsening-functional-change', 'stop', 'It’s getting worse and changing how you move, so get it checked.')
  if (Object.entries(report.painMap ?? {}).some(([area, severity]) => /head|neck/.test(area) && Number(severity) > 0)) add('head-neck-concern', 'stop', 'Get head or neck pain checked before you play.')
  if (Number(report.illnessSymptoms) >= 4) add('significant-illness', 'stop', 'You’re too sick to train normally.')
  if ((report.heatSymptoms ?? []).some((symptom) => severeSymptoms.has(symptom))) add('concerning-post-event-symptom', 'stop', 'Tell an adult or trainer about this right away.')
  if (report.movementChanged && (report.newPain || /worse/i.test(report.painChange ?? ''))) add('pain-with-function-change', 'stop', 'New pain that changes how you move needs to be checked.')
  if (pain >= 5 && findings.length === 0) add('moderate-high-pain', 'limit', 'Skip anything that brings the pain back.')
  if (Number(report.fatigue ?? report.postFatigue) >= 5 && findings.length === 0) add('extreme-fatigue', 'limit', 'You’re exhausted, so keep it light.')
  return findings
}

export function hasStopFinding(findings = []) {
  return findings.some((finding) => finding.severity === 'stop')
}
