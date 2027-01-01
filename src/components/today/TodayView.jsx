import { format } from 'date-fns'
import { useEffect, useState } from 'react'
import { getTimedCards } from '../../domain/timedCards'
import { AppIcon } from '../ui/AppIcon'
import { DestinationCanvas, DestinationSection } from '../ui/layout/DestinationCanvas'
import { DayList, NowCard } from './DayList'
import { FoodAndWater } from './FoodAndWater'
import { getHeadline } from './todayModel'
import { useFoodLog } from './useFoodLog'

export function TodayView({
  athleteProfile,
  checkouts,
  correctedHistory = [],
  dailyWellness,
  eventChain = new Map(),
  history,
  nutritionHistory,
  recoveryCompletions = [],
  schedule,
  showTargets,
  onGoCheckIn,
  onOpenBody,
  onOpenCheckout,
  onOpenSchedule,
  onSaveWellness,
}) {
  const [now, setNow] = useState(() => new Date())
  const today = format(now, 'yyyy-MM-dd')
  const foodLog = useFoodLog(today)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const headline = getHeadline({ chain: eventChain, checkouts, history, now, schedule })
  const day = getTimedCards({
    athleteProfile,
    checkouts,
    history: correctedHistory,
    meals: dailyWellness?.date === today ? dailyWellness.nutritionEntries : [],
    now,
    plan: headline.plan,
    routines: recoveryCompletions,
    schedule,
  })

  function act(action) {
    if (action.type === 'log') foodLog.startLogging(action.meal, today)
    else if (action.type === 'checkout') onOpenCheckout(schedule.find((event) => event.id === action.eventId))
    else onOpenBody()
  }

  const top = <TopCard headline={headline} isSafety={day.current.isSafety} key="top" onCheckIn={() => onGoCheckIn(headline.event)} onOpenSchedule={onOpenSchedule} />
  const nowCard = <NowCard card={day.current} key="now" onAction={act} />

  return (
    <DestinationCanvas id="today" title="Today">
      <DestinationSection className="today-plan" destinationId="today" id="plan" label="Your day">
        {day.current.isSafety ? [nowCard, top] : [top, nowCard]}
        <DayList chain={eventChain} headlineId={headline.event?.id} onAction={act} rows={day.later} title="Later" />
        <DayList chain={eventChain} headlineId={headline.event?.id} onAction={act} rows={day.earlier} title="Earlier" />
      </DestinationSection>

      <DestinationSection destinationId="today" id="food" label="Food and water">
        <FoodAndWater athleteProfile={athleteProfile} checkouts={checkouts} log={foodLog} nutritionHistory={nutritionHistory} onSaveWellness={onSaveWellness} schedule={schedule} showTargets={showTargets} />
      </DestinationSection>
    </DestinationCanvas>
  )
}

function TopCard({ headline, isSafety, onCheckIn, onOpenSchedule }) {
  const { action, event, isSoFar, note, plan, title, todo, when, why } = headline
  return (
    <section aria-label="Next up" className="top-card">
      <time>{when}</time>
      <h2>{title}</h2>
      {/* A safety message replaces the score. It has its own card above this one. */}
      {event && !isSafety && (plan
        ? <p className={`top-card-verdict ${plan.tone}`}><strong>{plan.label}{isSoFar ? ' so far' : ''}</strong><span>{Math.round(plan.score)} of 100</span></p>
        : action && <p>Check in to see how ready you are.</p>)}
      {event && !isSafety && why && <p>{why}</p>}
      {event && !isSafety && todo && <p>{todo}</p>}
      {!isSafety && note && <p>{note}</p>}
      {action === 'update'
        ? <button className="secondary-button" onClick={onCheckIn} type="button">Feeling different? Update it</button>
        : action
        ? <button className="primary-button" onClick={onCheckIn} type="button">Check in<AppIcon name="arrow" size={18} /></button>
        : !event && !note && <button className="primary-button" onClick={onOpenSchedule} type="button">Add an event<AppIcon name="arrow" size={18} /></button>}
    </section>
  )
}
