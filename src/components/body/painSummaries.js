export function getPainIssueSummaries(painReports) {
  const summaries = new Map()

  for (const report of [...painReports].sort((first, second) => `${first.date}:${first.createdAt ?? ''}`.localeCompare(`${second.date}:${second.createdAt ?? ''}`))) {
    const key = `${report.bodyPart}:${report.side ?? 'center'}`
    const current = summaries.get(key)
    const label = formatPainAreaLabel(report)
    const severity = normalizePainSeverity(report.severity)

    if (!current) {
      summaries.set(key, {
        bodyPart: report.bodyPart,
        currentSeverity: severity,
        firstReportedDate: report.date,
        key,
        label,
        latestDate: report.date,
        peakSeverity: severity,
        side: report.side ?? 'center',
        trigger: report.triggerMovement,
      })
      continue
    }

    current.firstReportedDate = current.firstReportedDate < report.date ? current.firstReportedDate : report.date
    current.peakSeverity = Math.max(current.peakSeverity, severity)
    if (report.date >= current.latestDate) {
      current.currentSeverity = severity
      current.latestDate = report.date
      current.trigger = report.triggerMovement
    }
  }

  return [...summaries.values()]
    .filter((summary) => summary.currentSeverity > 0)
    .sort((first, second) => second.latestDate.localeCompare(first.latestDate))
}

function formatPainAreaLabel(report) {
  const side = report.side && report.side !== 'center' && !String(report.bodyPart).toLowerCase().startsWith(report.side.toLowerCase())
    ? `${report.side} `
    : ''
  return `${side}${report.bodyPart}`.replace(/\b\w/g, (character) => character.toUpperCase())
}

export function normalizePainSeverity(value) {
  const severity = Number(value) || 0
  return Math.max(0, Math.min(10, Math.round(severity > 10 ? severity / 10 : severity)))
}
