import { supabase } from '../lib/supabaseClient'
import { runRepositoryOperation } from './core'

export {
  createRecommendationRecord,
  upsertAthleteBaselines,
  upsertAthleteInsights,
} from '../lib/athleteData'

export function saveCoachingPlan({ idempotencyKey, plan, providerVersion, readinessAssessmentId }, options = {}) {
  return runRepositoryOperation({
    ...options,
    key: `coaching-plan:${idempotencyKey}`,
    operation: async () => {
      const { data, error } = await supabase.rpc('save_coaching_plan', {
        p_idempotency_key: idempotencyKey,
        p_plan: plan,
        p_provider_version: providerVersion ?? null,
        p_readiness_assessment_id: readinessAssessmentId,
      })
      if (error) throw error
      return data
    },
  })
}
