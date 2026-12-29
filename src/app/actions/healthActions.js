import { transitionPainIssue } from '../../domain/painLifecycle'
import {
  clearCheckIns,
  clearPainReports,
  clearTrainingCheckouts,
  createPainIssue,
  createShareAuditLog,
  deleteHistoryEntryComplete,
  deleteRecoveryPlan,
  deleteRecoveryRoutineCompletion,
  deleteShareAuditLog,
  updatePainIssue,
  upsertDailyWellness,
} from '../../repositories'

export function createHealthActions(ctx) {
  const {
    checkouts,
    isSupabaseSession,
    painIssues,
    painReports,
    recoveryCompletions,
    recoveryPlans,
    setCheckouts,
    setDailyWellness,
    setDataStatus,
    setHistory,
    setNutritionHistory,
    setPainIssues,
    setPainReports,
    setRecoveryCompletions,
    setRecoveryPlans,
    setSavedRoutines,
    setShareAuditLogs,
    shareAuditLogs,
    todayIso,
  } = ctx

  async function saveDailyWellness(nextWellness) {
    const wellness = {
      date: nextWellness.date ?? todayIso,
      hydrationMl: Math.max(0, Number(nextWellness.hydrationMl ?? 0)),
      nutritionEntries: nextWellness.nutritionEntries ?? [],
      mealTiming: nextWellness.mealTiming ?? {},
      nutritionGoalOverride: nextWellness.nutritionGoalOverride ?? {},
    }

    if (wellness.date === todayIso) setDailyWellness(wellness)
    setNutritionHistory((current) => [wellness, ...current.filter((entry) => entry.date !== wellness.date)])

    if (!isSupabaseSession) return

    try {
      const savedWellness = await upsertDailyWellness(wellness)
      if (savedWellness.date === todayIso) setDailyWellness(savedWellness)
      setNutritionHistory((current) => [savedWellness, ...current.filter((entry) => entry.date !== savedWellness.date)])
      setDataStatus('synced')
    } catch (error) {
      console.error(error)
      setDataStatus('error')
    }
  }

  async function savePainIssue(nextIssue) {
    const existing = nextIssue.id
      ? painIssues.find((issue) => issue.id === nextIssue.id)
      : null
    const issue = transitionPainIssue(existing, nextIssue, todayIso)

    if (!isSupabaseSession) {
      setPainIssues((current) => existing
        ? current.map((item) => item.id === issue.id ? issue : item)
        : [{ ...issue, id: `pain-issue-${Date.now()}` }, ...current])
      return
    }

    try {
      const savedIssue = existing
        ? await updatePainIssue(existing.id, issue)
        : await createPainIssue(issue)
      setPainIssues((current) => existing
        ? current.map((item) => item.id === savedIssue.id ? savedIssue : item)
        : [savedIssue, ...current])
    } catch (error) {
      console.error(error)
      setDataStatus('error')
    }
  }

  async function recordPainIssueShare(issue, recipientLabel) {
    const entry = {
      recipientLabel,
      reportReferenceId: issue.id ?? null,
      reportType: 'pain_issue_summary',
    }

    if (!isSupabaseSession) {
      setShareAuditLogs((current) => [{ ...entry, id: `share-${Date.now()}`, createdAt: new Date().toISOString() }, ...current])
      return true
    }

    try {
      const saved = await createShareAuditLog(entry)
      setShareAuditLogs((current) => [saved, ...current])
      return true
    } catch (error) {
      console.error(error)
      setDataStatus('error')
      return false
    }
  }

  async function removeShareAuditLog(id) {
    const previousLogs = shareAuditLogs
    setShareAuditLogs((current) => current.filter((entry) => entry.id !== id))

    if (!isSupabaseSession || String(id).startsWith('share-')) return

    try {
      await deleteShareAuditLog(id)
    } catch (error) {
      console.error(error)
      setShareAuditLogs(previousLogs)
      setDataStatus('error')
    }
  }

  async function deleteHistoryEntry(entry, kind) {
    if (!entry?.id) return

    if (kind === 'recovery-completion' || kind === 'mobility-routine') {
      const removedCompletion = recoveryCompletions.find((item) => item.id === entry.id) ?? entry
      setRecoveryCompletions((current) => current.filter((item) => item.id !== entry.id))

      if (isSupabaseSession) {
        try {
          await deleteRecoveryRoutineCompletion(entry.id)
        } catch (error) {
          console.error(error)
          setRecoveryCompletions((current) => [removedCompletion, ...current.filter((item) => item.id !== entry.id)])
          setDataStatus('error')
          throw error
        }
      }
      return
    }

    if (kind === 'recovery-plan') {
      const removedPlan = recoveryPlans.find((item) => item.id === entry.id) ?? entry
      setRecoveryPlans((current) => current.filter((item) => item.id !== entry.id))
      if (isSupabaseSession) {
        try {
          await deleteRecoveryPlan(entry.id)
        } catch (error) {
          console.error(error)
          setRecoveryPlans((current) => [removedPlan, ...current.filter((item) => item.id !== entry.id)])
          setDataStatus('error')
          throw error
        }
      }
      return
    }

    if (kind === 'recovery') {
      const checkout = checkouts.find((item) => item.id === entry.id)
      if (!checkout) return

      const recommendation = { ...(checkout.recommendation ?? {}) }
      delete recommendation.recoveryPlan
      const updatedCheckout = { ...checkout, recommendation }
      setCheckouts((current) => [updatedCheckout, ...current.filter((item) => item.id !== checkout.id)])

      if (isSupabaseSession) {
        try {
          await deleteHistoryEntryComplete('recovery', checkout.id)
        } catch (error) {
          console.error(error)
          setCheckouts((current) => [checkout, ...current.filter((item) => item.id !== checkout.id)])
          setDataStatus('error')
          throw error
        }
      }
      return
    }

    if (kind === 'checkout') {
      const removedPainReports = painReports.filter((report) => report.sourceId === entry.id)
      setCheckouts((current) => current.filter((item) => item.id !== entry.id))
      setPainReports((current) => current.filter((report) => report.sourceId !== entry.id))

      if (isSupabaseSession) {
        try {
          await deleteHistoryEntryComplete('checkout', entry.id)
        } catch (error) {
          console.error(error)
          setCheckouts((current) => [entry, ...current.filter((item) => item.id !== entry.id)])
          setPainReports((current) => [...removedPainReports, ...current.filter((report) => report.sourceId !== entry.id)])
          setDataStatus('error')
          throw error
        }
      }
      return
    }

    const removedPainReports = painReports.filter((report) => report.sourceId === entry.id)
    setHistory((current) => current.filter((item) => item.id !== entry.id))
    setPainReports((current) => current.filter((report) => report.sourceId !== entry.id))

    if (isSupabaseSession) {
      try {
        await deleteHistoryEntryComplete('check_in', entry.id)
      } catch (error) {
        console.error(error)
        setHistory((current) => [entry, ...current.filter((item) => item.id !== entry.id)])
        setPainReports((current) => [...removedPainReports, ...current.filter((report) => report.sourceId !== entry.id)])
        setDataStatus('error')
        throw error
      }
    }
  }

  async function clearHistory(cutoffDate) {
    if (isSupabaseSession) {
      try {
        await clearCheckIns(cutoffDate)
        await clearTrainingCheckouts(cutoffDate)
        await clearPainReports(cutoffDate)
      } catch (error) {
        console.error(error)
        setDataStatus('error')
        return
      }
    }

    setHistory((current) =>
      cutoffDate
        ? current.filter((entry) => !entry.date || entry.date < cutoffDate)
        : [],
    )
    setCheckouts((current) =>
      cutoffDate
        ? current.filter((entry) => !entry.date || entry.date < cutoffDate)
        : [],
    )
    setPainReports((current) =>
      cutoffDate
        ? current.filter((entry) => !entry.date || entry.date < cutoffDate)
        : [],
    )
  }

  async function clearAllHealthHistory({ remotelyCleared = false } = {}) {
    if (isSupabaseSession && !remotelyCleared) {
      try {
        await Promise.all([
          clearCheckIns(),
          clearTrainingCheckouts(),
          clearPainReports(),
        ])
      } catch (error) {
        console.error(error)
        setDataStatus('error')
        return
      }
    }

    setHistory([])
    setCheckouts([])
    setPainReports([])
    setPainIssues([])
    setSavedRoutines([])
    setRecoveryCompletions([])
    setRecoveryPlans([])
    setDailyWellness({ date: todayIso, hydrationMl: 0, nutritionEntries: [] })
    setNutritionHistory([])
  }

  return {
    saveDailyWellness,
    savePainIssue,
    recordPainIssueShare,
    removeShareAuditLog,
    deleteHistoryEntry,
    clearHistory,
    clearAllHealthHistory,
  }
}
