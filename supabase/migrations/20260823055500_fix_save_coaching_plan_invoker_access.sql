-- Keep coaching-plan persistence SECURITY INVOKER without requiring clients to
-- have USAGE on the private schema. Ownership is proven through the caller's
-- RLS-visible active athlete membership.

create or replace function public.save_coaching_plan(
  p_readiness_assessment_id uuid,
  p_plan jsonb,
  p_idempotency_key text,
  p_provider_version text default null
)
returns public.coaching_plans
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target_athlete_id uuid;
  saved public.coaching_plans;
begin
  if p_plan is null or jsonb_typeof(p_plan) <> 'object' then
    raise exception 'A coaching plan object is required' using errcode = '22023';
  end if;
  if nullif(trim(p_idempotency_key), '') is null then
    raise exception 'An idempotency key is required' using errcode = '22023';
  end if;

  select assessment.athlete_id into target_athlete_id
  from public.readiness_assessments assessment
  where assessment.id = p_readiness_assessment_id
    and exists (
      select 1
      from public.athlete_memberships membership
      where membership.athlete_id = assessment.athlete_id
        and membership.user_id = (select auth.uid())
        and membership.status = 'active'
        and membership.relationship_role = 'athlete'
        and 'health' = any(membership.permission_scopes)
    );

  if target_athlete_id is null then
    raise exception 'Assessment not found or not accessible' using errcode = '42501';
  end if;

  insert into public.coaching_plans (
    athlete_id, readiness_assessment_id, idempotency_key, schema_version,
    policy_version, evidence_version, provider_version, action_horizons,
    explanation, plan_json
  ) values (
    target_athlete_id, p_readiness_assessment_id, p_idempotency_key,
    coalesce((p_plan ->> 'schemaVersion')::integer, 3),
    coalesce(nullif(p_plan ->> 'policyVersion', ''), 'recommendation-policy-6.0.0'),
    coalesce(nullif(p_plan ->> 'evidenceVersion', ''), 'athlete-guidance-2026-08-22'),
    p_provider_version,
    coalesce(p_plan -> 'actionHorizons', '{}'::jsonb),
    coalesce(p_plan ->> 'explanation', ''),
    p_plan
  )
  on conflict (idempotency_key) do update
    set schema_version = excluded.schema_version,
        policy_version = excluded.policy_version,
        evidence_version = excluded.evidence_version,
        action_horizons = excluded.action_horizons,
        plan_json = excluded.plan_json,
        explanation = excluded.explanation,
        provider_version = excluded.provider_version,
        generated_at = now()
  where public.coaching_plans.athlete_id = excluded.athlete_id
    and public.coaching_plans.readiness_assessment_id = excluded.readiness_assessment_id
  returning * into saved;

  if saved.id is null then
    raise exception 'Idempotency key belongs to another assessment' using errcode = '23505';
  end if;
  return saved;
end;
$$;

revoke all on function public.save_coaching_plan(uuid, jsonb, text, text) from public, anon;
grant execute on function public.save_coaching_plan(uuid, jsonb, text, text) to authenticated;
