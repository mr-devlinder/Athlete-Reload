import { useState } from 'react'
import { format, parseISO, startOfYear } from 'date-fns'
import { calendarWeekStart, localDateKey, parseLocalCalendarDate } from '../../utils/calendarDate'
import { createRecoveryHistoryRecords } from '../../domain/recovery/historyRecords'
import { getRecoveryPriorities } from '../../domain/recovery/recoveryPlanPresentation'
import { getAthleteInsights } from '../../domain/insights'
import { RecoveryPlanCard } from '../check-in/RecommendationCard'
import { DecisionHeader, EventPlanReport } from '../check-in/EventPlanModal'
import { SectionHeading } from '../ui/SectionHeading'
import { bodyPainAreas } from '../../data/bodyPainMap'
import { AppIcon } from '../ui/AppIcon'
import { DialogShell } from '../ui/DialogShell'
import { ReadinessRibbon, RecoverySignalBands, TrainingDemandRiver } from '../charts/AthleteDataArt'
import { DestinationCanvas, DestinationSection } from '../ui/layout/DestinationCanvas'
import { Dialog, Menu } from '../ui/overlays/OverlayPrimitives'
import { MetricStateCard } from '../ui/MetricStateCard'

const clearOptions = [
  { label: 'Today', days: 0 },
  { label: '3 days', days: 2 },
  { label: '5 days', days: 4 },
  { label: '1 week', days: 6 },
  { label: '3 weeks', days: 20 },
  { label: '1 month', days: 30 },
  { label: '6 months', days: 182 },
  { label: '1 year', days: 365 },
  { label: '2 years', days: 730 },
  { label: 'All time', days: null },
]
const recordFilters = [
  ['all', 'All'],
  ['check-in', 'Check-Ins'],
  ['checkout', 'Checkouts'],
  ['recovery-plan', 'Recovery Plans'],
  ['mobility-routine', 'Mobility Routines'],
]
export function HistoryView({ checkouts = [], history, onClear, onDeleteEntry, painReports = [], recoveryCompletions = [], recoveryPlans = [], savedRoutines = [], schedule = [], weekStartsOn = 1 }) {
  const hasSavedHistory = history.length > 0 || checkouts.length > 0 || recoveryCompletions.length > 0 || recoveryPlans.length > 0
  const [isClearModalOpen, setIsClearModalOpen] = useState(false)
  const [selectedEntry, setSelectedEntry] = useState(null)
  const [selectedWeek, setSelectedWeek] = useState(null)
  const [expandedWeeks, setExpandedWeeks] = useState(() => new Set([getCurrentWeekKey(weekStartsOn)]))
  const [expandedYears, setExpandedYears] = useState(() => new Set([getCurrentYearKey()]))
  const [timeWindow, setTimeWindow] = useState('7')
  const [recordFilter, setRecordFilter] = useState('all')
  const [focusView, setFocusView] = useState('readiness')
  const [customRange, setCustomRange] = useState({ start: '', end: '' })
  const filteredHistory = filterByWindow(history, timeWindow, customRange)
  const filteredCheckouts = filterByWindow(checkouts, timeWindow, customRange)
  const filteredRecovery = filterByWindow(recoveryCompletions, timeWindow, customRange)
  const filteredPlans = filterByWindow(recoveryPlans, timeWindow, customRange)
  const filteredPainReports = filterByWindow(painReports, timeWindow, customRange)
  const includeCheckIns = ['all', 'check-in'].includes(recordFilter)
  const includeCheckouts = ['all', 'checkout'].includes(recordFilter)
  const includePlans = ['all', 'recovery-plan'].includes(recordFilter)
  const includeRoutines = ['all', 'mobility-routine'].includes(recordFilter)
  const archive = getHistoryArchive(includeCheckIns ? filteredHistory : [], includeCheckouts ? filteredCheckouts : [], includeRoutines ? filteredRecovery : [], includePlans ? filteredPlans : [], weekStartsOn)
  const flatArchiveItems = archive.flatMap((year) => year.weeks.flatMap((week) => week.items))
  const summary = getWindowSummary(filteredHistory, filteredCheckouts)
  const analytics = getHistoryAnalytics(filteredHistory, filteredCheckouts, filteredRecovery)
  const chartData = getQuestionChartData(filteredHistory, filteredCheckouts, filteredRecovery, schedule)
  const windowInsights = getAthleteInsights({ history: filteredHistory, checkouts: filteredCheckouts, painReports: filteredPainReports, recoveryCompletions: filteredRecovery })
  const windowLabel = getHistoryWindowLabel(timeWindow, customRange)
  const progressViews = {
    readiness: { icon: 'readiness', title: 'Readiness', eyebrow: 'How prepared you have felt', rows: [['Average readiness', summary.readiness == null ? 'No data' : `${summary.readiness}/100`], ['Check-ins recorded', summary.checkInCount], ['Current direction', analytics.readinessDetail]] },
    load: { icon: 'workload', title: 'Training load', eyebrow: 'What you have asked of your body', rows: [['Completed minutes', analytics.sessionMinutes], ['Session-RPE load', summary.load], ['High-intensity sessions', analytics.highIntensity]] },
    recovery: { icon: 'recovery', title: 'Recovery', eyebrow: 'How your body has responded', rows: [['Average sleep', analytics.sleep], ['Average fatigue', analytics.fatigue], ['Recovery completion', analytics.recoveryRate == null ? 'No data' : `${analytics.recoveryRate}%`]] },
    availability: { icon: 'pain', title: 'Pain & availability', eyebrow: 'What has affected movement', rows: [['Check-ins with pain', analytics.painReports], ['Recurring areas', analytics.painAreas], ['Current direction', analytics.painDirection]] },
  }

  async function clearRange(option) {
    await onClear(getCutoffDate(option.days))
    setIsClearModalOpen(false)
  }

  function toggleWeek(weekKey) {
    setExpandedWeeks((current) => {
      const next = new Set(current)

      if (next.has(weekKey)) {
        next.delete(weekKey)
      } else {
        next.add(weekKey)
      }

      return next
    })
  }

  function toggleYear(yearKey) {
    setExpandedYears((current) => {
      const next = new Set(current)

      if (next.has(yearKey)) {
        next.delete(yearKey)
      } else {
        next.add(yearKey)
      }

      return next
    })
  }

  return (
    <DestinationCanvas description="Your performance trends, recent load, recovery response, and the records behind every signal." id="progress" title="Progress">
      <DestinationSection className="history-view" destinationId="progress" id="summary" label="Progress summary">
      <section className="history-window-controls" aria-label="History time window">
        <div role="group" aria-label="Preset time windows">
          {[['7', '7 days'], ['28', '28 days'], ['84', '12 weeks'], ['all', 'All time'], ['custom', 'Custom']].map(([value, label]) => <button aria-pressed={timeWindow === value} className={timeWindow === value ? 'active' : ''} key={value} onClick={() => setTimeWindow(value)} type="button">{label}</button>)}
        </div>
        {timeWindow === 'custom' && <div className="history-custom-range"><label>From<input type="date" value={customRange.start} onChange={(event) => setCustomRange((current) => ({ ...current, start: event.target.value }))} /></label><label>To<input type="date" value={customRange.end} onChange={(event) => setCustomRange((current) => ({ ...current, end: event.target.value }))} /></label></div>}
        <button className="remove-button compact-action" disabled={!hasSavedHistory} onClick={() => setIsClearModalOpen(true)} type="button">Clear saved history</button>
      </section>

      <section className="history-overview" aria-label="Athlete analytics">
        <div className="history-overview-lead"><span>Current window</span><strong>{summary.readiness == null ? 'Building your baseline' : summary.readiness >= 80 ? 'Responding near your normal' : summary.readiness >= 65 ? 'More recovery demand than usual' : 'A demanding stretch'}</strong><p>{summary.checkInCount} check-ins and {summary.checkoutCount} completed sessions contribute to this view.</p></div>
        <HistoryMetric label="Readiness" value={summary.readiness == null ? 'No data' : summary.readiness} unit={summary.readiness == null ? '' : '/100'} detail={analytics.readinessDetail} />
        <HistoryMetric label="Weekly load" value={analytics.weeklyLoad} unit="units" detail={`${analytics.sessionMinutes} min completed`} />
        <HistoryMetric label="Recovery" value={analytics.recoveryRate == null ? 'No data' : `${analytics.recoveryRate}%`} detail={`${filteredRecovery.length} routines recorded`} />
      </section>

      <div className="progress-focus">
        <div className="progress-view-tabs" role="tablist" aria-label="Progress view">
          {Object.entries(progressViews).map(([key, view]) => (
            <button aria-controls={`progress-panel-${key}`} aria-selected={focusView === key} id={`progress-tab-${key}`} key={key} onClick={() => setFocusView(key)} role="tab" type="button">
              <AppIcon name={view.icon} size={19} />
              <span>{view.title}</span>
            </button>
          ))}
        </div>
        <div aria-labelledby={`progress-tab-${focusView}`} id={`progress-panel-${focusView}`} role="tabpanel">
          <AnalyticsPanel key={focusView} {...progressViews[focusView]} />
        </div>
      </div>

      </DestinationSection>
      <DestinationSection className="history-view" destinationId="progress" id="patterns" label="Performance patterns">

      <section className="history-question-charts" aria-label="History trend charts">
        <HistoryQuestionChart data={chartData.readiness} question="How has my readiness changed?" empty="Save at least three check-ins to see a readiness trend.">
          <ReadinessRibbon data={chartData.readiness} eventKey="importantEvent" label="Readiness over the selected date range" />
        </HistoryQuestionChart>
        <HistoryQuestionChart data={chartData.load} question="How hard has training felt recently?" empty="Complete at least three checkouts to see session load.">
          <TrainingDemandRiver data={chartData.load} />
        </HistoryQuestionChart>
        <HistoryQuestionChart data={chartData.recovery} question="Is pain changing, and am I completing recovery?" empty="Three pain or recovery records are needed before this comparison appears.">
          <RecoverySignalBands data={chartData.recovery} />
        </HistoryQuestionChart>
      </section>

      <section className="history-insights-section"><div className="history-section-heading history-pattern-heading"><div><span>{windowLabel}</span><h2>Patterns worth watching</h2></div></div><div className="trend-grid history-pattern-grid">
        {windowInsights.map((insight, index) => <HistoryInsightCard index={index} insight={insight} key={insight.id} windowLabel={windowLabel} />)}
        {windowInsights.length === 0 && <HistoryPatternEmptyState checkInCount={filteredHistory.length} checkoutCount={filteredCheckouts.length} painCount={filteredPainReports.length} recoveryCount={filteredRecovery.length} windowLabel={windowLabel} />}
      </div></section>

      <section className="future-metric-space" aria-labelledby="future-metrics-title">
        <div className="history-section-heading">
          <div><span>Connected metrics</span><h2 id="future-metrics-title">Ready when your data is</h2></div>
        </div>
        <div className="future-metric-grid">
          <MetricStateCard description="A personal HRV baseline will appear after enough overnight readings from a supported source." icon="pulse" label="HRV baseline" state="empty" />
          <MetricStateCard description="Connect a supported source in Settings to compare resting heart rate with your own normal range." icon="readiness" label="Resting heart rate" state="empty" />
          <MetricStateCard description="Sleep timing will show regularity and event context—not a generic ideal bedtime." icon="sleep" label="Sleep timing" state="empty" />
          <MetricStateCard description="Imported sessions remain separate from scheduled events until a verified source is connected." icon="sessions" label="Imported workouts" state="unsupported" />
        </div>
      </section>

      </DestinationSection>
      <DestinationSection className="history-view" destinationId="progress" id="records" label="Source records">

      <section className="history-records-section"><div className="history-section-heading records-heading"><div><span>Records</span><h2>Your Athlete Reload archive</h2></div><div className="record-filters" role="group" aria-label="Record type">{recordFilters.map(([value,label]) => <button aria-pressed={recordFilter === value} key={value} onClick={() => setRecordFilter(value)} type="button">{label}</button>)}</div></div>
      <div className="history-list">
        {archive.length === 0 ? (
          <article className="empty-history">
            <span><AppIcon name="report" size={22} /></span>
            <div><strong>{getRecordEmptyTitle(recordFilter)}</strong><p>Try a wider timeframe or keep logging to build this archive.</p></div>
          </article>
        ) : recordFilter === 'all' ? (
          archive.map((year) => (
            <section className="history-archive-group" key={year.key}>
              <button className="history-archive-toggle" onClick={() => toggleYear(year.key)} type="button">
                <span>{expandedYears.has(year.key) ? 'Hide' : 'Show'}</span>
                <strong>{year.label}</strong>
                <em>{year.itemCount} item{year.itemCount === 1 ? '' : 's'}</em>
              </button>

              {expandedYears.has(year.key) && (
                <div className="history-archive-content">
                  {year.weeks.map((week) => (
                    <section className="history-week" key={week.key}>
                      <div className="history-week-header">
                        <button className="history-week-toggle" onClick={() => toggleWeek(week.key)} type="button">
                          <span>{expandedWeeks.has(week.key) ? 'Hide' : 'Show'}</span>
                          <strong>Week of {week.label}</strong>
                          <em>{week.items.length} item{week.items.length === 1 ? '' : 's'}</em>
                        </button>
                        <button className="secondary-button compact-action" onClick={() => setSelectedWeek(week)} type="button">
                          Weekly report
                        </button>
                      </div>

                      {expandedWeeks.has(week.key) && (
                        <div className="history-week-items">
                          <HistoryGroup
                            checkouts={week.items.filter((item) => item.kind === 'checkout')}
                            checkIns={week.items.filter((item) => item.kind === 'check-in')}
                            recoveryCompletions={week.items.filter((item) => item.kind === 'recovery-completion')}
                            recoveryPlans={week.items.filter((item) => item.kind === 'recovery-plan')}
                            onDeleteEntry={onDeleteEntry}
                            onSelectEntry={setSelectedEntry}
                          />
                        </div>
                      )}
                    </section>
                  ))}
                </div>
              )}
            </section>
          ))
        ) : (
          <section className="history-filtered-records" aria-label={`${getRecordFilterLabel(recordFilter)} records`}>
            <HistoryGroup
              checkouts={flatArchiveItems.filter((item) => item.kind === 'checkout')}
              checkIns={flatArchiveItems.filter((item) => item.kind === 'check-in')}
              recoveryCompletions={flatArchiveItems.filter((item) => item.kind === 'recovery-completion')}
              recoveryPlans={flatArchiveItems.filter((item) => item.kind === 'recovery-plan')}
              onDeleteEntry={onDeleteEntry}
              onSelectEntry={setSelectedEntry}
              visibleKinds={[recordFilter]}
            />
          </section>
        )}
      </div>
      </section>

      {selectedEntry && <Dialog className="history-overlay-dialog" onClose={() => setSelectedEntry(null)} open title="Record details">
        <HistoryModal
          entry={selectedEntry}
          onClose={() => setSelectedEntry(null)}
          savedRoutines={savedRoutines}
        />
      </Dialog>}

      {isClearModalOpen && <Dialog className="history-overlay-dialog" onClose={() => setIsClearModalOpen(false)} open title="Clear saved history">
        <ClearHistoryModal
          onClear={clearRange}
          onClose={() => setIsClearModalOpen(false)}
        />
      </Dialog>}

      {selectedWeek && (
        <WeeklyReportModal
          week={selectedWeek}
          onClose={() => setSelectedWeek(null)}
        />
      )}
      </DestinationSection>
    </DestinationCanvas>
  )
}

function HistoryQuestionChart({ children, data, empty, question }) {
  return <details className="history-question-chart"><summary><span><small>Trend question</small><strong>{question}</strong></span><AppIcon name="chevron" size={19} /></summary><div className="history-question-chart-body">{data.length < 3 ? <p className="history-chart-empty">{empty}</p> : <div className="history-chart-canvas">{children}</div>}</div></details>
}

function getQuestionChartData(history, checkouts, recovery, schedule) {
  const importantDates = new Set(schedule.filter((event) => ['important', 'priority'].includes(event.importance)).map((event) => event.date))
  const readiness = history.slice().sort(byDate).map((entry) => ({
    label: shortDate(entry.date),
    readiness: finiteOrNull(entry.score),
    importantEvent: importantDates.has(entry.date) ? 'Priority event' : '',
  })).filter((entry) => entry.readiness != null)
  const load = checkouts.slice().sort(byDate).map((entry) => ({
    label: shortDate(entry.sessionDate ?? entry.date),
    sessionLoad: Number(entry.sessionLoad) || Number(entry.actualMinutes ?? 0) * Number(entry.difficulty ?? 0),
  }))
  const recoveryByDate = new Map()
  for (const entry of history) {
    const pain = Math.max(Number(entry.pain) || 0, ...Object.values(entry.painMap ?? {}).map(Number))
    if (pain > 0) recoveryByDate.set(entry.date, { ...(recoveryByDate.get(entry.date) ?? {}), pain: pain * 10 })
  }
  for (const entry of recovery) {
    const date = String(entry.finishedAt ?? entry.completedAt ?? '').slice(0, 10)
    if (date) recoveryByDate.set(date, { ...(recoveryByDate.get(date) ?? {}), completion: finiteOrNull(entry.completionPercentage) })
  }
  const recoveryData = [...recoveryByDate.entries()].sort(([first], [second]) => first.localeCompare(second)).map(([date, values]) => ({ label: shortDate(date), ...values }))
  return { readiness, load, recovery: recoveryData }
}

function finiteOrNull(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function byDate(first, second) {
  return String(first.date ?? first.sessionDate ?? first.completedAt ?? '').localeCompare(String(second.date ?? second.sessionDate ?? second.completedAt ?? ''))
}

function shortDate(value) {
  if (!value) return ''
  try { return format(parseISO(String(value).slice(0, 10)), 'MMM d') } catch { return String(value) }
}

function getHistoryWindowLabel(windowValue, customRange) {
  if (windowValue === '7') return 'Past 7 days'
  if (windowValue === '28') return 'Past 28 days'
  if (windowValue === '84') return 'Past 12 weeks'
  if (windowValue === 'all') return 'All time'
  if (customRange.start && customRange.end) return `${shortDate(customRange.start)} to ${shortDate(customRange.end)}`
  if (customRange.start) return `Since ${shortDate(customRange.start)}`
  if (customRange.end) return `Through ${shortDate(customRange.end)}`
  return 'Custom range'
}

function filterByWindow(entries, windowValue, customRange) {
  if (windowValue === 'all') return entries
  const today = new Date()
  const cutoff = windowValue === 'custom'
    ? (customRange.start ? new Date(`${customRange.start}T00:00:00`) : null)
    : startOfLocalDayOffset(today, -(Number(windowValue) - 1))
  const end = windowValue === 'custom' && customRange.end
    ? new Date(`${customRange.end}T23:59:59.999`)
    : endOfLocalDay(today)
  return entries.filter((entry) => {
    const value = entry.date ?? entry.sessionDate ?? entry.completedAt ?? entry.generatedAt ?? entry.refreshedAt ?? entry.createdAt
    if (!value) return false
    const parsed = new Date(String(value).includes('T') ? value : `${value}T12:00:00`)
    return !Number.isNaN(parsed.getTime()) && (!cutoff || parsed >= cutoff) && parsed <= end
  })
}

function startOfLocalDayOffset(date, dayOffset) {
  const value = new Date(date)
  value.setDate(value.getDate() + dayOffset)
  value.setHours(0, 0, 0, 0)
  return value
}

function endOfLocalDay(date) {
  const value = new Date(date)
  value.setHours(23, 59, 59, 999)
  return value
}

function HistoryMetric({ detail, label, unit = '', value }) {
  return <div className="history-overview-metric"><span>{label}</span><strong>{value}<small>{unit}</small></strong><p>{detail}</p></div>
}

function HistoryInsightCard({ index, insight, windowLabel }) {
  const confidence = Math.max(0, Math.min(100, Math.round(Number(insight.confidence ?? 0) * 100)))
  return <article className="insight-card history-insight-card" style={{ '--history-signal-strength': `${confidence}%` }}>
    <div className="history-insight-lead"><span className="history-insight-icon"><AppIcon name={getInsightIcon(insight.id)} size={21} /></span><div><small>Pattern {String(index + 1).padStart(2, '0')} · {windowLabel}</small><strong>{insight.title}</strong></div></div>
    <p>{insight.summary}</p>
    <footer><span>{insight.sampleSize} contributing record{insight.sampleSize === 1 ? '' : 's'}</span><div className="history-confidence"><i aria-hidden="true"><b /></i><small>{confidence}% signal confidence</small></div></footer>
  </article>
}

function HistoryPatternEmptyState({ checkInCount, checkoutCount, painCount, recoveryCount, windowLabel }) {
  const evidence = [['Check-ins', checkInCount, 'readiness'], ['Sessions', checkoutCount, 'workload'], ['Pain reports', painCount, 'pain'], ['Recovery', recoveryCount, 'recovery']]
  const total = evidence.reduce((sum, [, count]) => sum + count, 0)
  return <article className="history-pattern-empty"><div className="history-pattern-empty-copy"><span><AppIcon name="trend" size={24} /></span><div><small>{windowLabel}</small><strong>No reliable pattern in this window yet</strong><p>{total ? 'The selected window has activity, but not enough comparable records for a pattern to clear the evidence threshold.' : 'There are no contributing records in the selected window. Choose a wider range or keep logging to build this view.'}</p></div></div><div className="history-pattern-evidence">{evidence.map(([label, count, icon]) => <span key={label}><AppIcon name={icon} size={17} /><strong>{count}</strong><small>{label}</small></span>)}</div></article>
}

function getInsightIcon(id = '') {
  if (id.includes('sleep')) return 'sleep'
  if (id.includes('pain') || id.includes('soreness')) return 'pain'
  if (id.includes('recovery')) return 'recovery'
  if (id.includes('effort') || id.includes('duration')) return 'workload'
  return 'trend'
}

function AnalyticsPanel({ eyebrow, rows, title }) {
  return <details className="history-analytics-panel" open><summary><header><span>{eyebrow}</span><h3>{title}</h3></header><AppIcon name="chevron" size={18} /></summary><div>{rows.map(([label, value]) => <p key={label}><span>{label}</span><strong>{value ?? 'Not enough data'}</strong></p>)}</div></details>
}

function getHistoryAnalytics(history, checkouts, recovery) {
  const finite = (items) => items.map(Number).filter(Number.isFinite)
  const averageDisplay = (items, suffix = '') => items.length ? `${average(items)}${suffix}` : 'Not enough data'
  const performanceValues = checkouts.map((entry) => entry.performanceRating).filter(Boolean)
  const favorable = performanceValues.filter((value) => ['Better', 'Much better', 'Normal', 'A little better'].includes(value)).length
  const painEntries = history.filter((entry) => Number(entry.pain) > 0 || Object.values(entry.painMap ?? {}).some((value) => Number(value) > 0))
  const painAreas = new Set(painEntries.flatMap((entry) => Object.entries(entry.painMap ?? {}).filter(([, value]) => Number(value) > 0).map(([key]) => key)))
  const sessionMinutes = checkouts.reduce((sum, entry) => sum + Number(entry.actualMinutes ?? 0), 0)
  const completedRecovery = recovery.filter((entry) => entry.entry?.completedAt || entry.completedAt)
  const firstHalfPain = painEntries.slice(Math.floor(painEntries.length / 2)).length
  const recentPain = painEntries.slice(0, Math.max(1, Math.floor(painEntries.length / 2))).length
  return {
    averageRpe: averageDisplay(finite(checkouts.map((entry) => entry.difficulty)), '/10'),
    fatigue: averageDisplay(finite(history.map((entry) => entry.fatigue)), '/5'),
    highIntensity: checkouts.filter((entry) => Number(entry.difficulty) >= 8).length,
    painAreas: painAreas.size || 'None recorded',
    painDirection: painEntries.length < 2 ? 'Not enough data' : recentPain < firstHalfPain ? 'Less frequent' : recentPain > firstHalfPain ? 'More frequent' : 'Stable',
    painReports: painEntries.length,
    performance: performanceValues.length ? `${favorable} of ${performanceValues.length} normal or better` : 'Not enough data',
    readinessDetail: history.length >= 4 ? 'Compared across saved check-ins' : 'More check-ins needed for a stable baseline',
    recoveryRate: recovery.length ? Math.round((completedRecovery.length / recovery.length) * 100) : null,
    sessionMinutes,
    sleep: averageDisplay(finite(history.map((entry) => entry.sleep)), 'h'),
    soreness: averageDisplay(finite(history.map((entry) => entry.soreness)), '/5'),
    weeklyLoad: Math.round(checkouts.reduce((sum, entry) => sum + (Number(entry.sessionLoad) || Number(entry.actualMinutes ?? 0) * Number(entry.difficulty ?? 0)), 0) / Math.max(1, Math.ceil(28 / 7))),
  }
}

function getWindowSummary(history, checkouts) {
  const scores = history.map((entry) => entry.score).filter((score) => score != null && Number.isFinite(Number(score))).map(Number)
  const readiness = scores.length ? average(scores) : null
  const load = Math.round(checkouts.reduce((sum, entry) => sum + (Number(entry.sessionLoad) || (Number(entry.actualMinutes) || 0) * (Number(entry.difficulty) || 0)), 0))
  const soreness = history.map((entry) => Number(entry.soreness)).filter(Number.isFinite)
  const midpoint = Math.floor(soreness.length / 2)
  const recent = midpoint ? average(soreness.slice(0, midpoint)) : null
  const earlier = midpoint ? average(soreness.slice(midpoint)) : null
  return {
    checkInCount: history.length,
    checkoutCount: checkouts.length,
    load,
    readiness,
    sorenessChange: recent == null || earlier == null ? null : Math.round((recent - earlier) * 10) / 10,
  }
}

function HistoryGroup({ checkouts, checkIns, onDeleteEntry, onSelectEntry, recoveryCompletions, recoveryPlans, visibleKinds = ['check-in', 'checkout', 'recovery-plan', 'mobility-routine'] }) {
  const recoveryRecords = recoveryCompletions.map((item) => ({ ...item, historyKind: 'mobility-routine' }))
  return (
    <>
      {visibleKinds.includes('check-in') && <div className="history-subsection">
        <p className="eyebrow">Check-ins</p>
        {checkIns.length === 0 ? (
          <p>No check-ins this week.</p>
        ) : (
          checkIns.map((item) => (
            <HistoryRow
              className="history-row"
              entry={item.entry}
              key={`check-${item.entry.id ?? item.entry.date}-${item.entry.createdAt ?? item.entry.note}`}
              kind="check-in"
              onDeleteEntry={onDeleteEntry}
              onSelectEntry={onSelectEntry}
            >
              <div
                className={`score-ring history-score-ring ${getReadinessBand(item.entry.score)}`}
                style={{ '--score': `${item.entry.score}%` }}
              >
                <span>{item.entry.score}</span>
              </div>
              <div>
                <p className="eyebrow">{formatHistoryDate(item.entry)}</p>
                <strong>{item.entry.eventTitle ?? item.entry.session}</strong>
              </div>
            </HistoryRow>
          ))
        )}
      </div>}

      {visibleKinds.includes('checkout') && <div className="history-subsection">
        <p className="eyebrow">Checkouts</p>
        {checkouts.length === 0 ? (
          <p>No checkouts this week.</p>
        ) : (
          checkouts.map((item) => (
            <HistoryRow
              className="history-row checkout-history-row"
              entry={item.entry}
              key={`checkout-${item.entry.id}`}
              kind="checkout"
              onDeleteEntry={onDeleteEntry}
              onSelectEntry={onSelectEntry}
            >
              <span className="history-record-kind">Checkout</span>
              <div>
                <p className="eyebrow">{formatCheckoutDate(item.entry)}</p>
                <strong>{item.entry.title}</strong>
                <small>{item.entry.actualMinutes} min · {item.entry.participation ?? item.entry.completionLevel}</small>
              </div>
            </HistoryRow>
          ))
        )}
      </div>}

      {visibleKinds.includes('recovery-plan') && <div className="history-subsection">
        <p className="eyebrow">Recovery Plans</p>
        {recoveryPlans.length === 0 ? <p>No Recovery Plans this week.</p> : recoveryPlans.map((item) => {
          const plan = item.entry.plan ?? {}
          const priorities = getRecoveryPriorities(plan)
          const eventTitle = item.entry.contextSnapshot?.event?.title ?? item.entry.contextSnapshot?.checkout?.title ?? 'Post-event recovery'
          return <HistoryRow className="history-row recovery-plan-history-row" entry={item.entry} key={`recovery-plan-${item.entry.id}`} kind="recovery-plan" onDeleteEntry={onDeleteEntry} onSelectEntry={onSelectEntry}><span className="history-record-kind recovery-plan-record-kind">Recovery Plan</span><div><p className="eyebrow">{format(parseISO(item.entry.generatedAt ?? item.entry.refreshedAt), 'MMM d, yyyy · h:mm a')}</p><strong>{eventTitle}</strong><small>{priorities.length} priorit{priorities.length === 1 ? 'y' : 'ies'}{priorities[0] ? ` · ${priorities[0]}` : ''}</small></div></HistoryRow>
        })}
      </div>}

      {visibleKinds.includes('mobility-routine') && <div className="history-subsection">
        <p className="eyebrow">Mobility Routines</p>
        {recoveryRecords.length === 0 ? (
          <p>No Mobility Routines this week.</p>
        ) : (
          recoveryRecords.map((item) => {
            const isCompletion = true
            const plan = { routine: item.entry.details?.routineSnapshot ?? item.entry.details?.plan?.routine ?? {} }
            const exerciseCount = plan?.routine?.exercises?.length ?? item.entry.details?.exerciseCount ?? 0
            const savedAt = isCompletion ? item.entry.completedAt : item.entry.createdAt

            return <HistoryRow className="history-row mobility-history-row" entry={item.entry} key={`${item.historyKind}-${item.entry.id}`} kind="mobility-routine" onDeleteEntry={onDeleteEntry} onSelectEntry={onSelectEntry}>
              <span className="history-record-kind mobility-record-kind">Mobility Routine</span>
              <div>
                <p className="eyebrow">{savedAt ? format(parseISO(savedAt), 'MMM d, yyyy · h:mm a') : formatCheckoutDate(item.entry)}</p>
                <strong>{plan?.routine?.routineName ?? plan?.routine?.title ?? 'Mobility routine'}</strong>
                <small>{Math.max(1, Math.round(Number(item.entry.plannedDurationSeconds ?? plan?.routine?.estimatedDurationSeconds ?? 0) / 60))} min · {exerciseCount} exercise{exerciseCount === 1 ? '' : 's'} · {Math.round(item.entry.completionPercentage ?? 0)}% completed</small>
              </div>
            </HistoryRow>
          })
        )}
      </div>}
    </>
  )
}

function getRecordFilterLabel(filter) {
  return recordFilters.find(([value]) => value === filter)?.[1] ?? 'Records'
}

function getRecordEmptyTitle(filter) {
  const label = filter === 'all' ? 'records' : getRecordFilterLabel(filter).toLowerCase()
  return `No ${label} available within the selected timeframe.`
}

function HistoryRow({ children, className, entry, kind, onDeleteEntry, onSelectEntry }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const detailEntry = kind === 'check-in' ? entry : { ...entry, historyKind: kind }

  function openDetails() {
    setIsMenuOpen(false)
    onSelectEntry(detailEntry)
  }

  async function deleteEntry() {
    if (!onDeleteEntry || isDeleting) return
    setDeleteError('')
    setIsDeleting(true)
    try {
      await onDeleteEntry(entry, kind)
      setIsMenuOpen(false)
    } catch {
      setIsDeleting(false)
      setDeleteError('This record could not be deleted right now. Check your connection and try again.')
    }
  }

  return (
    <article className={`${className} history-row-with-menu${isMenuOpen ? ' history-row-menu-open' : ''}`}>
      <button className="history-row-main" onClick={openDetails} type="button">
        {children}
      </button>
      <div className="history-quick-actions">
        <Menu className="history-overlay-menu" label="History item actions" onOpenChange={setIsMenuOpen} open={isMenuOpen} placement="bottom-end" trigger={<button aria-label="History item actions" className="history-more-button app-icon-button" type="button"><AppIcon name="more" size={20} /></button>}>
          <p className="overlay-menu-label">Record options</p>
          <button onClick={openDetails} role="menuitem" type="button">
            <span className="overlay-menu-icon"><AppIcon name="report" size={18} /></span>
            <span><strong>View details</strong><small>Open inputs and recommendation</small></span>
            <AppIcon name="arrow" size={16} />
          </button>
          {onDeleteEntry && <button className="history-delete-action overlay-menu-danger" disabled={isDeleting} onClick={deleteEntry} role="menuitem" type="button">
            <span className="overlay-menu-icon"><AppIcon name="close" size={18} /></span>
            <span><strong>{isDeleting ? 'Deleting…' : 'Delete record'}</strong><small>Remove this entry permanently</small></span>
          </button>}
          {deleteError && <p className="form-error" role="alert">{deleteError}</p>}
        </Menu>
      </div>
    </article>
  )
}

function WeeklyReportModal({ week, onClose }) {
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

function ClearHistoryModal({ onClear, onClose }) {
  return (
    <div className="modal-backdrop history-modal-backdrop" onClick={onClose}>
      <section
        className="event-modal history-modal glass-panel"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="schedule-header">
          <SectionHeading
            eyebrow="Clear history"
            title="Choose a time range."
          />
          <button className="ghost-close" onClick={onClose} type="button">
            Close
          </button>
        </div>

        <div className="clear-range-grid">
          {clearOptions.map((option) => (
            <button
              className="remove-button compact-action"
              key={option.label}
              onClick={() => onClear(option)}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

function HistoryModal({ entry, onClose, savedRoutines }) {
  if (entry.historyKind === 'checkout') {
    return <CheckoutHistoryModal entry={entry} onClose={onClose} />
  }

  if (entry.historyKind === 'recovery-completion') {
    return <RecoveryCompletionHistoryModal entry={entry} onClose={onClose} savedRoutines={savedRoutines} />
  }

  if (entry.historyKind === 'mobility-routine') {
    return <RecoveryCompletionHistoryModal entry={entry} onClose={onClose} savedRoutines={savedRoutines} />
  }

  if (entry.historyKind === 'recovery-plan') {
    return <RecoveryPlanRecordModal entry={entry} onClose={onClose} />
  }

  return (
    <div className="modal-backdrop ai-decision-backdrop history-modal-backdrop" onClick={onClose}>
      <section
        className="event-modal ai-decision-modal history-checkin-decision-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <DecisionHeader context={{ session: `${entry.eventTitle ?? entry.session} · ${formatHistoryDate(entry)}` }} onClose={onClose} />

        {entry.recommendation ? (
          <EventPlanReport
            checkIn={entry}
            recommendation={entry.recommendation}
          />
        ) : (
          <div className="history-readiness-summary">
            <div
              className={`score-ring ${getReadinessBand(entry.score)}`}
              style={{ '--score': `${entry.score}%` }}
            >
              <span>{entry.score}</span>
            </div>
            <div>
              <strong>{entry.eventTitle ?? entry.session}</strong>
              <p>Saved check-in.</p>
            </div>
          </div>
        )}

        {entry.note && (
          <div className="history-note ai-decision-history-note">
            <strong>Notes</strong>
            <p>{entry.note}</p>
          </div>
        )}
        <footer className="ai-decision-footer"><button className="primary-button" onClick={onClose} type="button">Close</button></footer>
      </section>
    </div>
  )
}

function CheckoutHistoryModal({ entry, onClose }) {
  const detailSections = getCheckoutDetailSections(entry)
  const painSections = getPainDetailSections(entry)

  return (
    <div className="modal-backdrop history-modal-backdrop" onClick={onClose}>
      <section
        className="event-modal history-modal glass-panel"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="schedule-header">
          <SectionHeading
            eyebrow={formatCheckoutDate(entry)}
            title="Checkout details."
          />
          <button className="ghost-close" onClick={onClose} type="button">
            Close
          </button>
        </div>

        {entry.recommendation && (
          <RecoveryPlanCard
            recommendation={entry.recommendation}
            session={entry.title}
          />
        )}

        <div className="history-detail-sections">
          {detailSections.map((section) => (
            <section className="history-detail-section" key={section.title}>
              <h3>{section.title}</h3>
              <div className="history-detail-grid">
                {section.items.map(([label, value]) => (
                  <span key={label}>
                    <strong>{label}</strong>
                    {value}
                  </span>
                ))}
              </div>
            </section>
          ))}

          {painSections.length > 0 && (
            <section className="history-detail-section">
              <h3>Post-event pain map</h3>
              <div className="history-pain-stack">
                {painSections.map((section) => (
                  <article className="history-pain-card" key={section.title}>
                    <strong>{section.title}</strong>
                    <div className="history-detail-grid">
                      {section.items.map(([label, value]) => (
                        <span key={label}>
                          <strong>{label}</strong>
                          {value}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </section>
    </div>
  )
}

function getReadinessBand(score) {
  if (Number(score) >= 75) return 'readiness-green'
  if (Number(score) >= 50) return 'readiness-yellow'
  return 'readiness-red'
}

function RecoveryPlanRecordModal({ entry, onClose }) {
  const plan = entry.plan ?? {}
  const sections = plan.reportSections ?? []
  const priorities = getRecoveryPriorities(plan)
  const eventTitle = entry.contextSnapshot?.event?.title ?? entry.contextSnapshot?.checkout?.title ?? 'Post-event recovery'
  return <div className="modal-backdrop history-modal-backdrop" onClick={onClose}><section className="event-modal history-modal recovery-plan-record-modal glass-panel" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true"><div className="schedule-header"><SectionHeading eyebrow="Recovery Plan" title={eventTitle} /><button className="ghost-close" onClick={onClose} type="button">Close</button></div><p>{plan.summary}</p>{priorities.length > 0 && <section className="history-detail-section recovery-plan-priorities"><h3>{priorities.length} priorities</h3><ol>{priorities.map((priority) => <li key={priority}>{priority}</li>)}</ol></section>}<div className="history-recovery-plan-sections">{sections.filter((section) => section.id !== 'recovery-priorities').map((section) => <section className="history-detail-section" key={section.id}><h3>{section.title}</h3><p>{section.summary}</p>{section.items?.length > 0 && <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul>}</section>)}</div><footer className="ai-decision-footer"><button className="primary-button" onClick={onClose} type="button">Done</button></footer></section></div>
}

function RecoveryCompletionHistoryModal({ entry, onClose, savedRoutines }) {
  const routine = entry.details?.routineSnapshot ?? entry.details?.plan?.routine ?? {}
  const plan = { routine, planType: entry.routineType }
  const savedRoutine = findSavedRecoveryRoutine(savedRoutines, plan, entry.sourceCheckoutId)

  return (
    <div className="modal-backdrop history-modal-backdrop" onClick={onClose}>
      <section
        className="event-modal history-modal recovery-history-modal glass-panel"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="schedule-header">
          <SectionHeading eyebrow="Mobility Routine" title={routine.routineName ?? routine.title ?? 'Mobility routine'} />
          <button className="ghost-close" onClick={onClose} type="button">Close</button>
        </div>
        <div className="history-detail-grid recovery-history-summary">
          <span><strong>Finished</strong>{format(parseISO(entry.finishedAt ?? entry.completedAt), 'MMM d, yyyy · h:mm a')}</span>
          <span><strong>Routine type</strong>{formatRecoveryPlanType(entry.routineType ?? plan?.planType)}</span>
          <span><strong>Routine length</strong>{Math.max(1, Math.round(Number(entry.plannedDurationSeconds ?? routine.estimatedDurationSeconds ?? 0) / 60))} min</span>
          <span><strong>Exercises</strong>{plan?.routine?.exercises?.length ?? entry.details?.exerciseCount ?? 'Not recorded'}</span>
          <span><strong>Completion</strong>{entry.completionPercentage == null ? 'Not measured' : `${Math.round(entry.completionPercentage)}%`}</span>
          <span><strong>Completed / skipped</strong>{entry.movementsCompleted?.length ?? 0} / {entry.movementsSkipped?.length ?? 0}</span>
          <span><strong>Body areas</strong>{getRecoveryRoutineAreas(plan?.routine)}</span>
          <span><strong>Equipment</strong>{getRecoveryRoutineEquipment(plan?.routine)}</span>
        </div>
        {entry.hurtEvents?.length > 0 && <section className="history-detail-section"><h3>Movement safety notes</h3><ul>{entry.hurtEvents.map((event, index) => <li key={`${event.movementId ?? event.exercise ?? 'movement'}-${index}`}>{event.exercise ?? event.movementId ?? 'Movement'}: {String(event.response ?? 'pain reported').replaceAll('_', ' ')}. Action: {String(event.actionTaken ?? 'stopped').replaceAll('_', ' ')}</li>)}</ul></section>}
        {routine?.exercises?.length ? <SavedRecoveryPlan plan={plan} /> : <p>No saved mobility sequence is available.</p>}
        {savedRoutine?.isFavorite && <p className="recovery-saved-message">Saved in your routine library.</p>}
      </section>
    </div>
  )
}

function SavedRecoveryPlan({ plan }) {
  const routine = plan.routine

  return (
    <section className="history-detail-section saved-recovery-plan">
      <p className="eyebrow">Mobility routine plan</p>
      <h3>{routine?.routineName ?? routine?.title ?? 'Mobility routine'}</h3>
      {routine?.goal && <p className="saved-recovery-goal"><strong>Goal</strong>{routine.goal}</p>}
      {routine?.summary && <p className="saved-recovery-summary">{routine.summary}</p>}

      {routine?.exercises?.length > 0 && (
        <div className="saved-recovery-routine">
          <strong>{Math.max(1, Math.round(Number(routine.estimatedDurationSeconds ?? (routine.durationMinutes ? routine.durationMinutes * 60 : 600)) / 60))}-minute routine</strong>
          <ol>
            {routine.exercises.map((exercise, index) => (
              <li key={`${exercise.name}-${index}`}>
                <details className="saved-recovery-exercise">
                  <summary>
                    <b>{exercise.name}</b>
                  </summary>
                  <div className="saved-recovery-exercise-plan">
                    <div className="saved-recovery-exercise-meta">
                      <span>{exercise.type ?? 'Mobility'}</span>
                      <em>{exercise.side ?? 'Both sides'}{exercise.durationSeconds ? ` · ${exercise.durationSeconds}s` : exercise.reps ? ` · ${exercise.reps} reps` : ''}</em>
                    </div>
                    {exercise.instruction && <p>{exercise.instruction}</p>}
                    {exercise.feel && <small><strong>You Should Feel:</strong> {formatRecoveryCue(exercise.feel)}</small>}
                    {exercise.avoid && <small><strong>Avoid:</strong> {formatRecoveryCue(exercise.avoid)}</small>}
                    {exercise.why && <small><strong>Why it is included:</strong> {exercise.why}</small>}
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  )
}

function formatRecoveryPlanType(value) {
  if (!value) return 'Recovery routine'
  return String(value).split('-').map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`).join(' ')
}

function formatRecoveryCue(value) {
  const text = String(value ?? '').trim().replace(/\s+/g, ' ')
  if (!text) return ''
  const sentence = `${text.charAt(0).toUpperCase()}${text.slice(1)}`
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`
}

function getRecoveryRoutineAreas(routine) {
  const areas = [...new Set(routine?.exercises?.map((exercise) => exercise.area).filter(Boolean) ?? [])]
  return areas.join(', ') || 'Full body'
}

function getRecoveryRoutineEquipment(routine) {
  const equipment = [...new Set(routine?.exercises?.map((exercise) => exercise.equipment).filter((item) => item && item.toLowerCase() !== 'none') ?? [])]
  return equipment.join(', ') || 'None'
}

function findSavedRecoveryRoutine(savedRoutines, plan, sourceCheckoutId) {
  if (sourceCheckoutId) return savedRoutines.find((routine) => routine.sourceCheckoutId === sourceCheckoutId)
  const signature = getRecoveryRoutineSignature(plan)
  return savedRoutines.find((routine) => getRecoveryRoutineSignature(routine.routine) === signature)
}

function getRecoveryRoutineSignature(plan) {
  const routine = plan?.routine ?? plan
  const exercises = routine?.exercises?.map((exercise) => `${exercise.name}|${exercise.side ?? ''}|${exercise.durationSeconds ?? exercise.reps ?? ''}`) ?? []
  return `${routine?.title ?? ''}::${exercises.join('::')}`
}

function formatHistoryDate(entry) {
  if (!entry.date) return entry.day

  return new Date(`${entry.date}T12:00:00`).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
  })
}

function formatCheckoutDate(entry) {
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

function getCheckoutDetailSections(entry) {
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

function getPainDetailSections(entry) {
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

function getCutoffDate(days) {
  if (days === null) return null

  const date = new Date()
  date.setDate(date.getDate() - days)

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function getHistoryArchive(history, checkouts, recoveryCompletions = [], recoveryPlans = [], weekStartsOn = 1) {
  const years = new Map()
  const items = [
    ...history.map((entry) => ({ date: entry.date, entry, kind: 'check-in' })),
    ...checkouts.map((entry) => ({ date: entry.date, entry, kind: 'checkout' })),
    ...createRecoveryHistoryRecords(recoveryPlans, recoveryCompletions, localDateKey),
  ].filter((item) => item.date)

  items.forEach((item) => {
    const itemDate = parseLocalCalendarDate(item.date)
    if (!itemDate) return
    const yearStart = startOfYear(itemDate)
    const weekStart = calendarWeekStart(itemDate, weekStartsOn)
    const yearKey = format(yearStart, 'yyyy')
    const weekKey = format(weekStart, 'yyyy-MM-dd')
    const year = years.get(yearKey) ?? {
      itemCount: 0,
      key: yearKey,
      label: format(yearStart, 'yyyy'),
      weeks: new Map(),
    }
    const week = year.weeks.get(weekKey) ?? {
      items: [],
      key: weekKey,
      label: format(weekStart, 'MMM d'),
    }

    week.items.push(item)
    year.weeks.set(weekKey, week)
    year.itemCount += 1
    years.set(yearKey, year)
  })

  return [...years.values()]
    .map((year) => ({
      ...year,
      weeks: [...year.weeks.values()]
        .map((week) => ({
          ...week,
          items: week.items.sort((first, second) => getHistoryItemSortValue(second) - getHistoryItemSortValue(first)),
        }))
        .sort((first, second) => second.key.localeCompare(first.key)),
    }))
    .sort((first, second) => second.key.localeCompare(first.key))
}

function getHistoryItemSortValue(item) {
  const time = item.entry.eventTime ?? item.entry.time ?? '12:00'
  const calendarTime = new Date(`${item.date}T${time}`).getTime()
  const exactTime = new Date(item.entry.completedAt ?? item.entry.createdAt ?? '').getTime()
  return calendarTime + (Number.isFinite(exactTime) ? exactTime % 86_400_000 : 0)
}

function getCurrentWeekKey(weekStartsOn = 1) {
  return format(calendarWeekStart(new Date(), weekStartsOn), 'yyyy-MM-dd')
}

function getCurrentYearKey() {
  return format(startOfYear(new Date()), 'yyyy')
}

function average(values, digits = 0) {
  const validValues = values.filter((value) => Number.isFinite(value))

  if (validValues.length === 0) return 0

  const result = validValues.reduce((total, value) => total + value, 0) / validValues.length

  return digits > 0 ? result.toFixed(digits) : Math.round(result)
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
