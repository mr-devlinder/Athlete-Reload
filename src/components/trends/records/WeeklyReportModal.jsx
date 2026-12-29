import { AppIcon } from '../../ui/AppIcon'
import { DialogShell } from '../../ui/DialogShell'
import { average } from '../trendData'

export function WeeklyReportModal({ week, onClose }) {
  const checkIns = week.items.filter((item) => item.kind === 'check-in').map((item) => item.entry)
  const checkouts = week.items.filter((item) => item.kind === 'checkout').map((item) => item.entry)
  const readinessValues = checkIns.filter((entry) => entry.score != null).map((entry) => Number(entry.score)).filter(Number.isFinite)
  const sleepValues = checkIns.map((entry) => Number(entry.sleep)).filter((value) => Number.isFinite(value) && value > 0)
  const fatigueValues = checkIns.filter((entry) => entry.fatigue != null).map((entry) => Number(entry.fatigue)).filter(Number.isFinite)
  const workloadValues = checkouts.filter((checkout) => checkout.actualMinutes != null && checkout.difficulty != null).map((checkout) => Number(checkout.actualMinutes) * Number(checkout.difficulty)).filter(Number.isFinite)
  const averageReadiness = readinessValues.length ? average(readinessValues) : null
  const averageSleep = sleepValues.length ? average(sleepValues, 1) : null
  const averageFatigue = fatigueValues.length ? average(fatigueValues, 1) : null
  const workload = workloadValues.length ? Math.round(workloadValues.reduce((total, value) => total + value, 0)) : null
  const painAreas = summarizePainAreas(checkIns)
  const availability = averageReadiness == null ? 'No readiness data' : averageReadiness >= 80 ? 'Mostly available' : averageReadiness >= 60 ? 'Modified training likely' : 'Recovery focus'
  const tone = averageReadiness == null ? 'neutral' : averageReadiness >= 80 ? 'positive' : averageReadiness >= 60 ? 'caution' : 'attention'

  return (
    <DialogShell className="weekly-report-dialog" description="A focused view of readiness, workload, and recovery signals from this week." eyebrow={`Week of ${week.label}`} onClose={onClose} title="Weekly athlete report.">
      <section className={`weekly-report-hero tone-${tone}`}>
        <span className="weekly-report-hero__icon"><AppIcon name="readiness" size={30} /></span>
        <div>
          <small>Average readiness</small>
          <strong>{averageReadiness == null ? 'No data' : `${averageReadiness}/100`}</strong>
          <p>{availability}</p>
        </div>
        <span className="weekly-report-hero__status">{tone === 'positive' ? 'Ready' : tone === 'caution' ? 'Monitor' : tone === 'attention' ? 'Recover' : 'Awaiting data'}</span>
      </section>
      <div className="weekly-report-grid">
        <WeeklyMetric icon="sessions" label="Check-ins" value={checkIns.length || 'No data'} />
        <WeeklyMetric icon="status" label="Checkouts" value={checkouts.length || 'No data'} />
        <WeeklyMetric icon="sleep" label="Average sleep" value={averageSleep == null ? 'No data' : `${averageSleep} hours`} />
        <WeeklyMetric icon="fatigue" label="Average fatigue" tone={averageFatigue >= 4 ? 'attention' : averageFatigue >= 3 ? 'caution' : averageFatigue == null ? 'neutral' : 'positive'} value={averageFatigue == null ? 'No data' : `${averageFatigue}/5`} />
        <WeeklyMetric icon="workload" label="Session workload" value={workload == null ? 'No data' : workload} />
        <WeeklyMetric icon="performance" label="Availability" tone={tone} value={availability} />
        <WeeklyMetric className="weekly-report-metric-wide" icon="pain" label="Pain pattern" tone={painAreas ? 'attention' : 'positive'} value={painAreas || 'No recurring pain areas'} />
      </div>
    </DialogShell>
  )
}

function WeeklyMetric({ className = '', icon, label, tone = 'neutral', value }) {
  return (
    <article className={`weekly-report-metric tone-${tone} ${className}`.trim()}>
      <span className="weekly-report-metric__icon"><AppIcon name={icon} size={22} /></span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </article>
  )
}

function summarizePainAreas(checkIns) {
  const counts = new Map()

  checkIns.forEach((entry) => {
    if (Number(entry.pain) <= 0 || !entry.location) return

    counts.set(entry.location, (counts.get(entry.location) ?? 0) + 1)
  })

  return [...counts.entries()]
    .sort((first, second) => second[1] - first[1])
    .map(([area, count]) => `${area} (${count})`)
    .join(', ')
}
