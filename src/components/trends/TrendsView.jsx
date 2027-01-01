import { useMemo, useState } from 'react'
import { getAthleteInsights } from '../../domain/insights'
import { DestinationCanvas, DestinationSection } from '../ui/layout/DestinationCanvas'
import { BodyChart, ReadinessChart, SleepAndFuelChart, TrainingChart } from './TrendCharts'
import { getTrends, periods } from './trendData'
import { TrendHistory } from './TrendHistory'

export function TrendsView({ athleteProfile, checkouts = [], history = [], nutritionHistory = [], onClear, onDeleteEntry, painReports = [], recoveryCompletions = [], schedule = [], todayIso, weekStartsOn = 1 }) {
  const [period, setPeriod] = useState('28')
  const trends = useMemo(
    () => getTrends({ checkouts, history, nutritionHistory, painReports, period, schedule, today: todayIso, weekStartsOn }),
    [checkouts, history, nutritionHistory, painReports, period, schedule, todayIso, weekStartsOn],
  )
  const patterns = useMemo(() => getAthleteInsights({ checkouts, history, painReports, today: todayIso }), [checkouts, history, painReports, todayIso])

  return (
    <DestinationCanvas
      action={<div aria-label="Period" className="segmented" role="group">{periods.map(([value, label]) => <button aria-pressed={period === value} key={value} onClick={() => setPeriod(value)} type="button">{label}</button>)}</div>}
      id="trends"
      title="Trends"
    >
      <DestinationSection destinationId="trends" id="charts" label="Trends">
        <p className="trend-summary">{trends.summary}</p>
        <div className="trend-cards">
          <ReadinessChart span={trends.span} trend={trends.readiness} />
          <TrainingChart trend={trends.training} />
          <BodyChart areas={trends.body} span={trends.span} />
          <SleepAndFuelChart carbs={trends.carbs} sleep={trends.sleep} span={trends.span} />
          <section aria-labelledby="trend-patterns" className="card trend-patterns">
            <h2 id="trend-patterns">Patterns</h2>
            {patterns.length === 0
              ? <p className="empty-note">Nothing has kept coming up in the last 4 weeks.</p>
              : <ul>{patterns.map((pattern) => <li key={pattern.id}><b>{pattern.kind}</b>{pattern.headline}<small>{pattern.basis}</small></li>)}</ul>}
          </section>
          <TrendHistory checkouts={checkouts} history={history} nutritionHistory={nutritionHistory} onClear={onClear} onDeleteEntry={onDeleteEntry} painReports={painReports} recoveryCompletions={recoveryCompletions} schedule={schedule} sport={athleteProfile?.sport} today={todayIso} unitSystem={athleteProfile?.unitSystem} />
        </div>
      </DestinationSection>
    </DestinationCanvas>
  )
}
