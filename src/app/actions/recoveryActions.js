import { bodyPainAreas, normalizePainMapScale } from '../../data/bodyPainMap'
import { getCheckoutRecommendation } from '../../domain/checkoutRecommendation'
import { addWrittenGuidance } from '../../domain/recommendation/writtenGuidance'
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
import { getNextScheduledEvent } from '../helpers/schedule'

export function createRecoveryActions(ctx) {
  const {
    checkouts,
    completedMobilityRoutines,
    dailyWellness,
    generatedRecoveryCheckoutIdsRef,
    history,
    isSupabaseSession,
    nextEvent,
    nutritionContext,
    recoveryPlans,
    savedRoutines,
    schedule,
    setDataStatus,
    setGeneratedMobilityRoutine,
    setGeneratedRecoveryPlan,
    setGuidanceNotice,
    setMobilityRoutineStatus,
    setPainReports,
    setRecoveryCompletions,
    setRecoveryPlans,
    setRecoveryPlanStatus,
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

  async function ensureCheckoutRecoveryPlan(recommendation, checkout, completedEvent, upcomingEvent) {
    if (!recommendation || !checkout?.id) return null
    generatedRecoveryCheckoutIdsRef.current.add(checkout.id)
    const existing = findRecoveryPlanForCheckout(recoveryPlans, checkout.id)
    if (hasRecoveryPlan(existing?.plan)) {
      setGeneratedRecoveryPlan({ ...existing.plan, generatedAt: existing.generatedAt ?? existing.refreshedAt, recordType: 'recovery_plan', sourceCheckoutId: checkout.id })
      setRecoveryPlanStatus('saved')
      return existing
    }

    const recoveryPlan = createCheckoutRecoveryPlan(recommendation, checkout)
    setGeneratedRecoveryPlan(recoveryPlan)
    setRecoveryPlanStatus('ready')
    try {
      return await ctx.persistLivingRecoveryPlan(recoveryPlan, checkout, completedEvent, upcomingEvent, {
        fueling: 'pending', hydration: 'pending', sleep: 'pending',
      })
    } catch (error) {
      console.warn('Unable to persist the checkout recovery plan.', error)
      setGeneratedRecoveryPlan(null)
      setRecoveryPlanStatus('error')
      setGuidanceNotice('Your checkout is saved, but the recovery plan could not be saved right now. Please try building it again in a moment.')
      return null
    }
  }

  async function generateRecoveryPlan() {
    const checkout = getLatestRecord(checkouts)
    if (!checkout) {
      setRecoveryPlanStatus('error')
      return null
    }
    const completedEvent = schedule.find((event) => event.id === checkout.eventId) ?? null
    const upcomingEvent = completedEvent ? getNextScheduledEvent(schedule, completedEvent) : nextEvent
    const recommendation = addWrittenGuidance(
      getCheckoutRecommendation(checkout, completedEvent ?? {}, upcomingEvent),
      { requestType: 'recovery_plan' },
    )
    return ctx.ensureCheckoutRecoveryPlan(recommendation, checkout, completedEvent, upcomingEvent)
  }

  function generateMobilityRoutine({ equipmentAvailable = [], routineType = 'session_recovery', targetBodyParts = [], timeAvailableMinutes = 10 } = {}) {
    const type = normalizeRoutineType(routineType)
    const latestCheckout = getLatestRecord(checkouts)
    if (type === 'session_recovery' && !latestCheckout) {
      setMobilityRoutineStatus('error')
      return
    }

    const latestReport = getLatestRecord([...checkouts, ...history])
    const painMap = normalizePainMapScale(latestReport?.painMap ?? {}, latestReport?.pain)
    const painRegions = Object.keys(painMap).filter((area) => Number(painMap[area]) > 0)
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
    generateRecoveryPlan,
    generateMobilityRoutine,
    startMobilityRoutine,
    completeMobilityRoutine,
    saveMobilityRoutine,
    reportRoutinePain,
  }
}
