import { useState } from 'react'
import { getAthleteInsights } from '../../domain/insights'
import { ReadinessRibbon, RecoverySignalBands, TrainingDemandRiver } from '../charts/AthleteDataArt'
import { AppIcon } from '../ui/AppIcon'
import { DestinationCanvas, DestinationSection } from '../ui/layout/DestinationCanvas'
import { Dialog } from '../ui/overlays/OverlayPrimitives'
import { HistoryGroup } from './HistoryRecords'
import { getRecordEmptyTitle, getRecordFilterLabel, recordFilters } from './recordFilters'
import { ClearHistoryModal } from './records/ClearHistoryModal'
import { HistoryModal } from './records/HistoryModal'
import { WeeklyReportModal } from './records/WeeklyReportModal'
import {
  filterByWindow,
  getCurrentWeekKey,
  getCurrentYearKey,
  getCutoffDate,
  getHistoryAnalytics,
  getHistoryArchive,
  getHistoryWindowLabel,
  getInsightIcon,
  getQuestionChartData,
  getWindowSummary,
} from './trendData'

export function TrendsView({ checkouts = [], history, onClear, onDeleteEntry, painReports = [], recoveryCompletions = [], recoveryPlans = [], savedRoutines = [], schedule = [], weekStartsOn = 1 }) {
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
    <DestinationCanvas id="trends" title="Trends">
      <DestinationSection className="history-view" destinationId="trends" id="summary" label="Progress summary">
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
      <DestinationSection className="history-view" destinationId="trends" id="patterns" label="Performance patterns">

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

      </DestinationSection>
      <DestinationSection className="history-view" destinationId="trends" id="records" label="Source records">

      <section className="history-records-section"><div className="history-section-heading records-heading"><div><span>Records</span><h2>Everything you’ve logged</h2></div><div className="record-filters" role="group" aria-label="Record type">{recordFilters.map(([value,label]) => <button aria-pressed={recordFilter === value} key={value} onClick={() => setRecordFilter(value)} type="button">{label}</button>)}</div></div>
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

function AnalyticsPanel({ eyebrow, rows, title }) {
  return <details className="history-analytics-panel" open><summary><header><span>{eyebrow}</span><h3>{title}</h3></header><AppIcon name="chevron" size={18} /></summary><div>{rows.map(([label, value]) => <p key={label}><span>{label}</span><strong>{value ?? 'Not enough data'}</strong></p>)}</div></details>
}
