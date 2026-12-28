import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const migration = readFileSync(new URL('../../supabase/migrations/20260823054319_add_canonical_readiness_and_data_sources.sql', import.meta.url), 'utf8')

describe('canonical Supabase migration', () => {
  it('creates physical canonical tables and idempotently backfills them', () => {
    for (const [canonical, legacy] of [
      ['athlete_sports', 'athlete_activities'], ['training_events', 'schedule_events'], ['pre_event_check_ins', 'check_ins'],
      ['post_event_reviews', 'training_checkouts'], ['health_concerns', 'pain_issues'], ['daily_wellness_entries', 'daily_wellness'],
      ['athlete_organizations', 'athlete_associations'], ['recovery_templates', 'saved_recovery_routines'],
      ['recovery_template_completions', 'recovery_routine_completions'], ['readiness_assessments', 'recommendations'],
    ]) {
      expect(migration).toContain(`create table if not exists public.${canonical}`)
      expect(migration).toContain(`insert into public.${canonical}`)
      expect(migration).toContain(`from public.${legacy}`)
    }
    expect(migration).not.toContain('create or replace view public.readiness_assessments')
  })

  it('uses ownership-bound coaching relationships and an invoker RPC', () => {
    expect(migration).toContain('foreign key (readiness_assessment_id, athlete_id)')
    expect(migration).toContain('foreign key (coaching_plan_id, athlete_id)')
    expect(migration).toContain('create or replace function public.save_coaching_plan')
    expect(migration).toContain('security invoker')
    expect(migration).toContain('enable row level security')
    expect(migration).toContain('private.resolve_legacy_athlete_id(source.user_id)')
  })
})
