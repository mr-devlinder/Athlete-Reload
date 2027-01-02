import { sessionTitle } from '../../domain/history/days'
import { describeSeverity, painLevel } from '../../domain/painTrail'
import { eventPicture } from '../../lib/eventPicture'
import { getNutritionTotals } from '../../lib/nutrition'
import { formatHydration } from '../../utils/units'

export function DayRecord({ day, sport, unitSystem }) {
  const { effort, food, insights, minutes, next, pain, plans, routines, sessions, sleep, waterMl } = day
  const totals = getNutritionTotals(food)
  const numbers = [['minutes', minutes], ['effort', effort != null && `${effort}/10`], ['hours slept', sleep]].filter(([, value]) => value || value === 0)

  return (
    <div className="day-record">
      <header style={{ '--picture': `url("${eventPicture(sessions[0]?.event, sport)}")` }}>
        <h3>{day.title}</h3>
      </header>
      {numbers.length > 0 && <dl className="day-numbers">{numbers.map(([label, value]) => <div key={label}><dd>{value}</dd><dt>{label}</dt></div>)}</dl>}
      {insights.length > 0 && <section><h4>What this day tells you</h4>{insights.map((line) => <p key={line}>{line}</p>)}</section>}
      {pain.map((area) => (
        <section key={area.label}>
          <h4>{area.label} that week</h4>
          <ol className="day-pain">{area.days.map(({ day: date, severity }) => (
            <li className={date === day.date ? 'current' : undefined} key={date}>
              <span aria-label={describeSeverity(severity)} data-level={painLevel(severity)} role="img">{severity ?? ''}</span>
              {new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' })}
            </li>
          ))}</ol>
        </section>
      ))}
      <section>
        <h4>What you did</h4>
        <ul>
          {sessions.map(({ checkout, event }, index) => <li key={event.id ?? index}>{sessionTitle({ event })}{checkout?.actualMinutes ? `, ${checkout.actualMinutes} minutes` : ''}{checkout?.difficulty ? `, effort ${checkout.difficulty} out of 10` : ''}{checkout ? '' : ', not checked out'}</li>)}
          {routines.map((routine) => <li key={routine.id}>{routine.details?.routineSnapshot?.title ?? 'Mobility routine'}</li>)}
        </ul>
      </section>
      {plans.length > 0 && <section><h4>The plan you had</h4>{plans.map((plan) => <p key={plan}>{plan}</p>)}</section>}
      {(food.length > 0 || waterMl >= 1) && <section>
        <h4>What you ate and drank</h4>
        {food.length > 0 && <>
          <p>{Math.round(totals.calories)} kcal · {Math.round(totals.carbohydrates)} g carbs · {Math.round(totals.protein)} g protein</p>
          <ul>{food.map((entry) => <li key={entry.id}>{entry.name}</li>)}</ul>
        </>}
        {waterMl >= 1 && <p>{formatHydration(waterMl, unitSystem)} of water</p>}
      </section>}
      {next.length > 0 && <section><h4>What happened next</h4><p>{next.join(' ')}</p></section>}
    </div>
  )
}
