import { assessRecommendationRequest, RECOMMENDATION_EVIDENCE_VERSION, RECOMMENDATION_POLICY_VERSION } from './recommendationPolicy.ts'
import { buildDeterministicPlan, toLegacyRecommendation, validateAndGuardPlan } from './coachingPlan.ts'
import { coachingInstruction, createDecisionPacket } from './decisionPacket.ts'
import { requestProviderJson, transcribeProviderAudio } from './providerClient.ts'

const configuredOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map((origin) => origin.trim()).filter(Boolean)
const allowedOrigins = new Set(['http://localhost:4173', 'http://localhost:5173', 'https://mr-devlinder.github.io', ...configuredOrigins])
const coachingRequestTypes = new Set(['check_in', 'post_checkout', 'quick_checkin', 'recovery_plan'])

Deno.serve(async (request) => {
  const correlationId = crypto.randomUUID()
  const corsHeaders = getCorsHeaders(request)
  if (!corsHeaders) return new Response('Origin not allowed', { status: 403 })
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders)

  try {
    if (!(await authenticate(request))) return jsonResponse({ error: 'Authentication required' }, 401, corsHeaders)
    const body = await parseBoundedJson(request)
    const requestType = String(body?.requestType ?? 'check_in')
    const inputAssessment = assessRecommendationRequest(body)
    if (!inputAssessment.complete) return jsonResponse({ error: 'More information is required before a safe recommendation can be explained.', ...inputAssessment }, 422, corsHeaders)

    if (requestType === 'voice_transcribe') return handleTranscription(body, corsHeaders)
    if (requestType === 'voice_extract') return handleExtraction(body, corsHeaders)
    if (!coachingRequestTypes.has(requestType)) return handleSpecializedRequest(body, corsHeaders)

    const guardPlan = buildDeterministicPlan(body)
    const apiKey = Deno.env.get('GEMINI_API_KEY')
    if (!apiKey) throw new RequestError(503, 'Personalized guidance is unavailable right now.')
    if (!(await consumeRateLimit(request))) throw new RequestError(429, 'Personalized guidance is busy right now. Please try again in a moment.')

    let provider
    try {
      provider = await requestProviderJson(apiKey, coachingInstruction, createDecisionPacket(body, guardPlan.actions))
    } catch (error) {
      logOperational('provider_failed', correlationId, error)
      throw new RequestError(503, 'Personalized guidance is unavailable right now.')
    }
    const plan = validateAndGuardPlan(provider.output, guardPlan, body.deterministicRecommendation, requestType)
    if (plan.source === 'deterministic_fallback') {
      logOperational('provider_response_rejected', correlationId, new Error('Provider response did not satisfy the guarded plan contract.'))
      throw new RequestError(503, 'Personalized guidance is unavailable right now.')
    }

    const dataQuality = buildDataQuality(body)
    const recommendation = { ...toLegacyRecommendation(plan, body.deterministicRecommendation), dataQuality }
    await persistPlan(request, body, { ...plan, dataQuality }, provider.operationalModel, correlationId)
    return jsonResponse({ coachingPlan: plan, recommendation, evidenceSourceIds: recommendation.evidenceSourceIds, evidenceVersion: RECOMMENDATION_EVIDENCE_VERSION, policyVersion: RECOMMENDATION_POLICY_VERSION, source: plan.source }, 200, corsHeaders)
  } catch (error) {
    logOperational('request_failed', correlationId, error)
    return jsonResponse({ error: error instanceof RequestError ? error.message : 'Personalized guidance is unavailable right now.' }, error instanceof RequestError ? error.status : 500, corsHeaders)
  }
})

async function handleTranscription(body: any, headers: Record<string, string>) {
  const apiKey = Deno.env.get('GEMINI_API_KEY')
  if (!apiKey) return jsonResponse({ error: 'Voice transcription is unavailable' }, 503, headers)
  const transcript = await transcribeProviderAudio(apiKey, String(body.audioBase64 ?? ''), String(body.mimeType ?? 'audio/webm'))
  return jsonResponse({ transcript }, 200, headers)
}

async function handleExtraction(body: any, headers: Record<string, string>) {
  const apiKey = Deno.env.get('GEMINI_API_KEY')
  if (!apiKey) return jsonResponse({ error: 'Voice extraction is unavailable' }, 503, headers)
  const schema = body?.logType === 'checkout'
    ? '{actualMinutes:number|null,difficulty:number|null,participation:string|null,postFatigue:number|null,postSoreness:number|null,performanceRating:string|null,movementChanged:boolean|null,newPain:boolean|null,notes:string}'
    : '{energy:number|null,fatigue:number|null,soreness:number|null,stress:number|null,sleep:number|null,sleepQuality:number|null,painConcern:boolean|null,symptomConcern:boolean|null,notes:string}'
  const instruction = `Extract only explicitly reported athlete information from the transcript. Never infer favorable defaults. Use null when unmentioned. Return only JSON matching ${schema}.`
  const provider = await requestProviderJson(apiKey, instruction, { transcript: String(body.transcript ?? '').slice(0, 4_000) })
  return jsonResponse({ extraction: provider.output }, 200, headers)
}

async function handleSpecializedRequest(body: any, headers: Record<string, string>) {
  const apiKey = Deno.env.get('GEMINI_API_KEY')
  if (!apiKey) return jsonResponse({ error: 'Personalized guidance is unavailable right now.' }, 503, headers)
  const instruction = body.requestType === 'mobility_routine'
    ? 'Return only a conservative JSON mobility routine using movements present in the supplied approved catalog. Do not diagnose, promise healing, or override pain restrictions.'
    : 'Return only a concise JSON recovery plan using supplied deterministic restrictions and approved actions. Do not diagnose, promise recovery, or prescribe medication or supplements.'
  const provider = await requestProviderJson(apiKey, instruction, createDecisionPacket(body, body?.approvedActions ?? []))
  return jsonResponse({ recommendation: provider.output, evidenceVersion: RECOMMENDATION_EVIDENCE_VERSION, policyVersion: RECOMMENDATION_POLICY_VERSION, source: 'personalized' }, 200, headers)
}

function getCorsHeaders(request: Request) {
  const origin = request.headers.get('Origin')
  if (origin && !allowedOrigins.has(origin)) return null
  return {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, idempotency-key',
    'Access-Control-Allow-Origin': origin ?? 'https://mr-devlinder.github.io',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

async function authenticate(request: Request) {
  const projectUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const authorization = request.headers.get('Authorization') ?? ''
  if (!projectUrl || !anonKey || !authorization.startsWith('Bearer ')) return false
  const response = await fetch(`${projectUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: authorization } })
  return response.ok
}

async function parseBoundedJson(request: Request) {
  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > 250_000) throw new RequestError(413, 'Request is too large')
  const body = await request.json()
  if (JSON.stringify(body).length > 250_000) throw new RequestError(413, 'Request is too large')
  return body
}

async function consumeRateLimit(request: Request) {
  const projectUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const authorization = request.headers.get('Authorization') ?? ''
  if (!projectUrl || !anonKey || !authorization) return false
  try {
    const response = await fetch(`${projectUrl}/rest/v1/rpc/consume_ai_request`, { method: 'POST', headers: { apikey: anonKey, Authorization: authorization, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_limit: 3, p_window_seconds: 60 }) })
    return response.ok && Boolean(await response.json())
  } catch { return false }
}

async function persistPlan(request: Request, body: any, plan: any, operationalModel: string, correlationId: string) {
  if (!body?.readinessAssessmentId) return
  const projectUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const authorization = request.headers.get('Authorization') ?? ''
  if (!projectUrl || !anonKey || !authorization) return
  try {
    await fetch(`${projectUrl}/rest/v1/rpc/save_coaching_plan`, {
      method: 'POST', headers: { apikey: anonKey, Authorization: authorization, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ p_readiness_assessment_id: body.readinessAssessmentId, p_plan: plan, p_idempotency_key: request.headers.get('idempotency-key') ?? correlationId, p_provider_version: operationalModel }),
    })
  } catch (error) { logOperational('persistence_failed', correlationId, error) }
}

function jsonResponse(payload: any, status: number, headers: Record<string, string>) { return new Response(JSON.stringify(payload), { status, headers: { ...headers, 'Content-Type': 'application/json' } }) }
function logOperational(stage: string, correlationId: string, error: unknown) { console.error(JSON.stringify({ stage, correlationId, error: error instanceof Error ? error.message : String(error) })) }

function buildDataQuality(body: any) {
  const missingInputs = Array.isArray(body?.athleteContext?.missing) ? body.athleteContext.missing.map(String).slice(0, 12) : []
  const baselineSamples = Number(body?.baseline?.sampleSize ?? body?.deterministicRecommendation?.baselineSampleSize ?? 0)
  return {
    baselineStatus: baselineSamples >= 14 ? 'established' : baselineSamples > 0 ? 'learning' : 'unavailable',
    baselineSamples: Math.max(0, Math.round(baselineSamples)),
    confidence: Number.isFinite(Number(body?.athleteContext?.confidence)) ? Number(body.athleteContext.confidence) : null,
    freshness: body?.athleteContext?.freshness ?? {},
    knownInputs: {
      completedSession: Boolean(body?.checkout),
      currentCheckIn: Boolean(body?.checkIn),
      event: Boolean(body?.selectedEvent ?? body?.event ?? body?.completedEvent),
      measuredSweatRate: Boolean(body?.athleteContext?.targets?.hydration?.duringMlPerHour),
    },
    limitations: [
      ...missingInputs,
      ...(!body?.athleteContext?.targets?.hydration?.duringMlPerHour ? ['No measured sweat rate; no hourly fluid target was inferred.'] : []),
      'Training decision support only; not diagnosis, medical clearance, or return-to-play approval.',
    ].slice(0, 12),
  }
}

class RequestError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}
