import { bodyPainAreas } from '../../data/bodyPainMap'
import { getPainTrails, getSoreAreaIds } from '../../domain/painTrail'
import { createCheckoutRecoveryPlan, findRecoveryPlanForCheckout, getRecoveryPlanInputSignature } from '../../domain/recovery/recoveryPlanIdentity'
import { buildDeterministicMobilityRoutine, normalizeRoutineType } from '../../domain/recovery/routineBuilder'
import {
  createPainReports,
  createRecoveryRoutineCompletion,
  createSavedRecoveryRoutine,
  updateRecoveryRoutineCompletion,
  upsertRecoveryPlan,
} from '../../repositories'
import { normalizePainAreaName } from '../helpers/checkIn'
import { getLatestRecord, hasRecoveryPlan, withoutNotes } from '../helpers/records'

export function createRecoveryActions(ctx) {
  const {
    checkouts,
    completedMobilityRoutines,
    dailyWellness,
    history,
    isSupabaseSession,
    nutritionContext,
    painReports,
    recoveryPlans,
    savedRoutines,
    setDataStatus,
    setGeneratedMobilityRoutine,
    setGuidanceNotice,
    setMobilityRoutineStatus,
    setPainReports,
    setRecoveryCompletions,
    setRecoveryPlans,
    setSavedRoutines,
    todayIso,
  } = ctx

  async function persistLivingRecoveryPlan(plan, checkout, completedEvent, upcomingEvent, actionStatuses = {}) {
    if (!plan) return null
    const record = {
      sourceCheckoutId: checkout?.id ?? null,
      sourceEventId: checkout?.eventId ?? completedEvent?.id ?? null,
      nextEventId: upcomingEvent?.id ?? null,
      plan,
      inputSignature: getRecoveryPlanInputSignature(checkout?.id),
      contextSnapshot: {
        checkout: checkout ? withoutNotes(checkout) : null,
        event: completedEvent ? withoutNotes(completedEvent) : null,
        nextEvent: upcomingEvent ? withoutNotes(upcomingEvent) : null,
        recentCheckin: history.find((entry) => entry.eventId === checkout?.eventId) ?? null,
        fatigue: checkout?.postFatigue ?? null,
        soreness: checkout?.postSoreness ?? null,
        pain: checkout?.painMap ?? null,
        sleep: dailyWellness?.sleep ?? null,
        nutritionContext,
        hydrationContext: { hydrationMl: dailyWellness?.hydrationMl ?? null },
        wellnessUpdatedAt: dailyWellness?.updatedAt ?? null,
      },
      actionStatuses,
      engineVersion: plan.engineVersion,
      promptVersion: plan.promptVersion,
      catalogVersion: plan.catalogVersion,
    }
    if (!isSupabaseSession) {
      const existing = findRecoveryPlanForCheckout(recoveryPlans, checkout?.id)
      if (existing) return existing
      const local = { ...record, generatedAt: plan.generatedAt, id: `recovery-plan-${Date.now()}`, type: 'recovery_plan' }
      setRecoveryPlans((current) => findRecoveryPlanForCheckout(current, checkout?.id) ? current : [local, ...current])
      return local
    }
    const saved = await upsertRecoveryPlan(record)
    setRecoveryPlans((current) => [saved, ...current.filter((item) => item.id !== saved.id)])
    return saved
  }

  // Saved with the checkout and kept in History.
  async function ensureCheckoutRecoveryPlan(recommendation, checkout, completedEvent, upcomingEvent) {
    if (!recommendation || !checkout?.id) return null
    const existing = findRecoveryPlanForCheckout(recoveryPlans, checkout.id)
    if (hasRecoveryPlan(existing?.plan)) return existing
    try {
      return await ctx.persistLivingRecoveryPlan(createCheckoutRecoveryPlan(recommendation, checkout), checkout, completedEvent, upcomingEvent, {
        fueling: 'pending', hydration: 'pending', sleep: 'pending',
      })
    } catch (error) {
      console.warn('Unable to save the recovery plan for this checkout.', error)
      setGuidanceNotice('Your checkout is saved, but its recovery plan could not be added to your history.')
      return null
    }
  }

  function generateMobilityRoutine({ equipmentAvailable = [], routineType = 'session_recovery', targetBodyParts = [], timeAvailableMinutes = 10 } = {}) {
    const type = normalizeRoutineType(routineType)
    const latestCheckout = getLatestRecord(checkouts)
    if (type === 'session_recovery' && !latestCheckout) {
      setMobilityRoutineStatus('error')
      return
    }

    const painRegions = getSoreAreaIds(getPainTrails({ checkouts, history, painReports, today: todayIso }), todayIso)
    const previousMovementIds = [
      ...savedRoutines.map((item) => item?.routine?.routine?.exercises ?? item?.routine?.exercises ?? []),
      ...completedMobilityRoutines.map((item) => item?.details?.routineSnapshot?.exercises ?? []),
    ].flat().map((exercise) => exercise?.movementId ?? exercise?.id).filter(Boolean)
    const routine = buildDeterministicMobilityRoutine({
      equipmentAvailable,
      painSensitiveRegions: painRegions,
      previousMovementIds,
      requestedDurationSeconds: Math.max(5, Math.min(30, Number(timeAvailableMinutes) || 10)) * 60,
      routineType: type,
      targetBodyParts,
    })
    if (!routine.exercises.length) {
      setGeneratedMobilityRoutine(null)
      setMobilityRoutineStatus('error')
      return
    }
    setGeneratedMobilityRoutine({
      ...routine,
      generatedAt: new Date().toISOString(),
      generationContext: { checkoutId: type === 'session_recovery' ? latestCheckout.id : null, equipmentAvailable, painRegions, targetBodyParts },
    })
    setMobilityRoutineStatus('ready')
  }

  async function startMobilityRoutine(sessionData) {
    const local = {
      ...sessionData,
      completedAt: sessionData.startedAt,
      details: { type: 'mobility_routine', routineSnapshot: sessionData.routineSnapshot },
      id: `mobility-routine-${Date.now()}`,
      sourceCheckoutId: sessionData.sourceCheckoutId ?? null,
      type: 'mobility_routine',
    }
    if (!isSupabaseSession) {
      setRecoveryCompletions((current) => [local, ...current])
      return local
    }
    try {
      const saved = await createRecoveryRoutineCompletion(local)
      setRecoveryCompletions((current) => [saved, ...current])
      return saved
    } catch (error) {
      console.error('Unable to start mobility routine', error)
      setDataStatus('error')
      throw error
    }
  }

  async function completeMobilityRoutine(completion) {
    const local = { ...completion, completedAt: completion.finishedAt, type: 'mobility_routine' }
    if (!isSupabaseSession || !completion.id || String(completion.id).startsWith('mobility-routine-')) {
      setRecoveryCompletions((current) => [local, ...current.filter((item) => item.id !== completion.id)])
      return local
    }
    try {
      const saved = await updateRecoveryRoutineCompletion(completion.id, completion)
      setRecoveryCompletions((current) => [saved, ...current.filter((item) => item.id !== saved.id)])
      return saved
    } catch (error) {
      console.error('Unable to complete mobility routine', error)
      setDataStatus('error')
      throw error
    }
  }

  async function saveMobilityRoutine(entry) {
    const routine = { ...entry, isFavorite: true, catalogVersion: entry.routine?.exercises?.[0]?.catalogVersion ?? 'mobility-catalog-3.0.0' }
    if (!isSupabaseSession) {
      const local = { ...routine, id: `saved-routine-${Date.now()}` }
      setSavedRoutines((current) => [local, ...current])
      return local
    }
    try {
      const saved = await createSavedRecoveryRoutine(routine)
      setSavedRoutines((current) => [saved, ...current])
      return saved
    } catch (error) {
      console.error('Unable to save mobility routine', error)
      setDataStatus('error')
      return null
    }
  }

  async function reportRoutinePain(report) {
    const severity = Number(report.severity)
    if (!report?.area || !Number.isFinite(severity) || severity <= 0) return

    const matchedArea = bodyPainAreas.find((area) => normalizePainAreaName(area.label) === normalizePainAreaName(report.area))
    const painReport = {
      bodyPart: matchedArea?.label ?? report.area,
      date: todayIso,
      notes: `Reported during recovery exercise: ${report.exercise ?? 'movement'}${report.type ? ` (${report.type})` : ''}${report.sameIssue ? `. Previously reported issue: ${report.sameIssue}` : ''}`,
      severity,
      side: matchedArea?.side ?? (/\bleft\b/i.test(report.area) ? 'left' : /\bright\b/i.test(report.area) ? 'right' : 'center'),
      sourceId: report.checkoutId,
      sourceType: 'recovery_routine',
      triggerMovement: report.exercise ?? '',
    }

    if (!isSupabaseSession) {
      setPainReports((current) => [{ ...painReport, id: `routine-pain-${Date.now()}`, createdAt: new Date().toISOString() }, ...current])
      return
    }

    try {
      const [saved] = await createPainReports([painReport])
      setPainReports((current) => [saved, ...current])
    } catch (error) {
      console.error(error)
      setDataStatus('error')
    }
  }

  return {
    persistLivingRecoveryPlan,
    ensureCheckoutRecoveryPlan,
    generateMobilityRoutine,
    startMobilityRoutine,
    completeMobilityRoutine,
    saveMobilityRoutine,
    reportRoutinePain,
  }
}
