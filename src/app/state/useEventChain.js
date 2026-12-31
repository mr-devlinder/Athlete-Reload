import { useEffect, useMemo, useState } from 'react'
import { getEventChain } from '../helpers/chain'
import { getTodayIso } from '../helpers/schedule'

// Recomputed when anything changes and once a minute, since readiness moves with time.
export function useEventChain({ athleteProfile, checkouts, dailyWellness, history, painIssues, painReports, recoveryCompletions, schedule }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  return useMemo(
    () => getEventChain({ athleteProfile, checkouts, dailyWellness, history, painIssues, painReports, recoveryCompletions, schedule, todayIso: getTodayIso() }, now),
    [athleteProfile, checkouts, dailyWellness, history, painIssues, painReports, recoveryCompletions, schedule, now],
  )
}
