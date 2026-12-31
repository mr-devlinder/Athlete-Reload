import { getPainReportsFromMap, normalizePainMapScale } from '../../data/bodyPainMap'
import { getCheckoutRecommendation } from '../../domain/checkoutRecommendation'
import { describeCheckoutChange } from '../../domain/voice/updates'
import { eventTitle } from '../../domain/voice/words'
import { createRecommendationRecord, saveCheckoutWithPainReports, upsertAthleteBaselines } from '../../repositories'
import { getRollingBaselineRecords } from '../../utils/baselines'
import { isEventActionable } from '../../utils/events'
import { getNextScheduledEvent } from '../helpers/schedule'

export function createCheckoutActions(ctx) {
  const {
    athleteProfile,
    checkouts,
    history,
    isSupabaseSession,
    recoveryCompletions,
    schedule,
    setActiveView,
    setCheckoutEvent,
    setCheckouts,
    setDataStatus,
    setPainReports,
    setSubmittedRecommendation,
    setSubmittedRecommendationContext,
  } = ctx

  async function saveCheckout(event, checkout, existingCheckout) {
    const preCheckIn = history.find((entry) => entry.eventId === event.id)
    checkout = {
      ...checkout,
      painMap: normalizePainMapScale(checkout.painMap, preCheckIn?.pain),
    }
    const nextScheduledEvent = getNextScheduledEvent(schedule, event)
    const finalRecommendation = getCheckoutRecommendation(checkout, event, nextScheduledEvent, { profile: athleteProfile })

    // Kept so scores from before an edit can be corrected.
    finalRecommendation.savedAt = new Date().toISOString()
    if (existingCheckout) finalRecommendation.original = existingCheckout.recommendation?.original ?? { actualMinutes: existingCheckout.actualMinutes, difficulty: existingCheckout.difficulty }

    const checkoutWithRecommendation = {
      ...checkout,
      recommendation: finalRecommendation,
    }

    const noteChange = (saved) => existingCheckout && ctx.noteUpdate({ checkouts: [saved, ...checkouts.filter((item) => item.id !== saved.id)] }, describeCheckoutChange(event))

    if (isSupabaseSession) {
      let savedCheckout
      let savedPainReports = []

      try {
        const result = await saveCheckoutWithPainReports(event, checkoutWithRecommendation, getPainReportsFromMap(
          checkout.painMap,
          {
            date: event.date,
            notes: '',
            painDetails: checkout.painDetails,
            relatedEventId: event.id,
            sourceId: existingCheckout?.id ?? null,
            sourceType: 'checkout',
            triggerMovement: checkout.painChange,
          },
        ), existingCheckout?.id ?? null)
        savedCheckout = result.record
        savedPainReports = result.painReports
      } catch (error) {
        console.error(error)
        setDataStatus('error')
        throw error
      }

      noteChange(savedCheckout)
      setCheckouts((current) => [
        savedCheckout,
        ...current.filter((item) => item.id !== savedCheckout.id),
      ])
      setPainReports((current) => [
        ...savedPainReports,
        ...current.filter((report) => report.sourceId !== savedCheckout.id && report.sourceId !== existingCheckout?.id),
      ])
      if (athleteProfile?.athleteId) {
        const recommendationRecord = await createRecommendationRecord({
          athleteId: athleteProfile.athleteId,
          sourceType: 'checkout',
          sourceId: savedCheckout.id,
          recommendation: finalRecommendation,
          contextSnapshot: { eventId: event.id, eventDate: event.date, sessionLoad: finalRecommendation.sessionLoad },
        }).catch((error) => { console.warn('Unable to store checkout recommendation record.', error); return null })
        if (recommendationRecord?.id) finalRecommendation.recordId = recommendationRecord.id
        upsertAthleteBaselines({
          athleteId: athleteProfile.athleteId,
          records: getRollingBaselineRecords({
            checkouts: [savedCheckout, ...checkouts.filter((item) => item.id !== savedCheckout.id)],
            event,
            history,
            painReports: savedPainReports,
            recoveryCompletions,
          }),
        }).catch((error) => console.warn('Unable to update checkout baselines.', error))
      }
      if (savedCheckout.recommendationNotPersisted) {
        setDataStatus('offline')
      } else {
        setDataStatus('synced')
      }
      await ctx.ensureCheckoutRecoveryPlan(finalRecommendation, savedCheckout, event, nextScheduledEvent)
      ctx.advanceCheckInAfterCheckout(event, savedCheckout)
      await new Promise((resolve) => window.setTimeout(resolve, 1000))
      setCheckoutEvent(null)
      setActiveView('Today')
      setSubmittedRecommendation(finalRecommendation)
      setSubmittedRecommendationContext({ title: eventTitle(event) })
      return
    }

    const savedCheckout = {
      ...checkout,
      actualMinutes: Number(checkout.actualMinutes),
      completionLevel: checkout.participation,
      createdAt: existingCheckout?.createdAt ?? new Date().toISOString(),
      date: event.date,
      difficulty: Number(checkout.difficulty),
      eventId: event.id,
      id: existingCheckout?.id ?? `checkout-${Date.now()}`,
      painChange: checkout.painChange,
      painMap: checkout.painMap,
      plannedLoad: event.load,
      plannedMinutes: Number(checkout.plannedMinutes),
      plannedType: event.type,
      recommendation: finalRecommendation,
      title: event.title || event.type,
    }

    noteChange(savedCheckout)
    setCheckouts((current) => [
      savedCheckout,
      ...current.filter((item) => item.id !== savedCheckout.id),
    ])
    setPainReports((current) => [
      ...getPainReportsFromMap(checkout.painMap, {
        date: event.date,
        notes: '',
        painDetails: checkout.painDetails,
        relatedEventId: event.id,
        sourceId: savedCheckout.id,
        sourceType: 'checkout',
        triggerMovement: checkout.painChange,
      }).map((report) => ({
        ...report,
        createdAt: new Date().toISOString(),
        id: `pain-${Date.now()}-${report.bodyPart}`,
      })),
      ...current.filter((report) => report.sourceId !== savedCheckout.id),
    ])
    await ctx.ensureCheckoutRecoveryPlan(finalRecommendation, savedCheckout, event, nextScheduledEvent)
    ctx.advanceCheckInAfterCheckout(event, savedCheckout)
    await new Promise((resolve) => window.setTimeout(resolve, 1000))
    setCheckoutEvent(null)
    setActiveView('Today')
    setSubmittedRecommendation(finalRecommendation)
    setSubmittedRecommendationContext({ title: eventTitle(event) })
  }

  function openCheckout(event) {
    if (!isEventActionable(event)) return
    setCheckoutEvent(event)
  }

  return {
    saveCheckout,
    openCheckout,
  }
}
