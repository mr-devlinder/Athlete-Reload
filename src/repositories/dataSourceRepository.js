import { supabase } from '../lib/supabaseClient'
import { runRepositoryOperation } from './core'

export function listDataSourceConnections(athleteId, options = {}) {
  return runRepositoryOperation({
    ...options,
    key: `data-sources:${athleteId}`,
    operation: async () => {
      const { data, error } = await supabase.from('data_source_connections').select('*').eq('athlete_id', athleteId).order('provider')
      if (error) throw error
      return data ?? []
    },
  })
}

export function updateDataSourceGuidance(connectionId, enabled, options = {}) {
  return runRepositoryOperation({
    ...options,
    key: `data-source-guidance:${connectionId}`,
    operation: async () => {
      const { data, error } = await supabase.from('data_source_connections').update({ enabled_for_guidance: Boolean(enabled), updated_at: new Date().toISOString() }).eq('id', connectionId).select().single()
      if (error) throw error
      return data
    },
  })
}
