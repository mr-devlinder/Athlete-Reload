const blockedKeys = new Set(['athleteId', 'userId', 'email', 'displayName', 'name', 'providerPayload', 'accessToken', 'refreshToken'])

export function createDecisionPacket(payload: any, allowedActions: any[]) {
  return redact({
    requestType: payload?.requestType,
    event: payload?.selectedEvent ?? payload?.event,
    currentState: payload?.checkIn ?? payload?.checkout,
    readiness: payload?.deterministicRecommendation,
    recentEvents: Array.isArray(payload?.athleteContext?.recentEvents) ? payload.athleteContext.recentEvents.slice(0, 7) : [],
    nextEvents: Array.isArray(payload?.athleteContext?.futureSchedule) ? payload.athleteContext.futureSchedule.slice(0, 3) : [],
    approvedMovementCatalog: Array.isArray(payload?.recoveryCatalog) ? payload.recoveryCatalog.slice(0, 60) : [],
    allowedActions,
  })
}

function redact(value: any): any {
  if (Array.isArray(value)) return value.slice(0, 12).map(redact)
  if (!value || typeof value !== 'object') return typeof value === 'string' ? value.slice(0, 600) : value
  return Object.fromEntries(Object.entries(value).filter(([key]) => !blockedKeys.has(key)).map(([key, item]) => [key, redact(item)]))
}

export const coachingInstruction = `You write concise athlete coaching language from an authoritative deterministic decision packet.
Return only JSON with explanation, actions, and optional trendInsight. Select only from allowedActions and preserve every actionId, sourceDomain, evidenceId, horizon, restriction, and stop condition exactly. You may improve ordering, whyNow, timing, and concrete steps that are specific to the selected event or completed session. Each action needs 2–3 steps. Check-in output may discuss only before_event and during_event. Post-checkout and recovery output may discuss only right_after, later_today, and next_few_days. Never diagnose, provide medical clearance, prescribe medication or supplements, promise recovery or score gains, infer hydration status from logs, invent missing data, reverse restrictions, or describe the product as AI.`
