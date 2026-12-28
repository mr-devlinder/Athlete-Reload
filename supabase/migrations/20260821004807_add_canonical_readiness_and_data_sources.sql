-- Canonical, additive product model. These are physical tables, backfilled from
-- legacy storage. Legacy tables remain intact for rollback and dual-write parity.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

drop view if exists public.athlete_sports;
drop view if exists public.training_events;
drop view if exists public.pre_event_check_ins;
drop view if exists public.post_event_reviews;
drop view if exists public.health_concerns;
drop view if exists public.daily_wellness_entries;
drop view if exists public.athlete_organizations;
drop view if exists public.recovery_templates;
drop view if exists public.recovery_template_completions;
drop view if exists public.readiness_assessments;
drop view if exists public.athlete_metric_baselines;

create table if not exists public.athlete_sports (like public.athlete_activities including all);
create table if not exists public.training_events (like public.schedule_events including all);
create table if not exists public.pre_event_check_ins (like public.check_ins including all);
create table if not exists public.post_event_reviews (like public.training_checkouts including all);
create table if not exists public.health_concerns (like public.pain_issues including all);
create table if not exists public.daily_wellness_entries (like public.daily_wellness including all);
create table if not exists public.athlete_organizations (like public.athlete_associations including all);
create table if not exists public.recovery_templates (like public.saved_recovery_routines including all);
create table if not exists public.recovery_template_completions (like public.recovery_routine_completions including all);
create table if not exists public.readiness_assessments (like public.recommendations including all);
create table if not exists public.athlete_metric_baselines (like public.athlete_baselines including all);

-- Production's older user-owned tables predate athlete_id. Add the canonical
-- owner explicitly and resolve it through the active athlete membership. The
-- preflight for this migration verifies that every legacy user has one.
-- On a database built from scratch the legacy tables already have athlete_id, so
-- the backfill below fills columns by name rather than appending one.
alter table public.training_events add column if not exists athlete_id uuid;
alter table public.pre_event_check_ins add column if not exists athlete_id uuid;
alter table public.post_event_reviews add column if not exists athlete_id uuid;
alter table public.health_concerns add column if not exists athlete_id uuid;
alter table public.daily_wellness_entries add column if not exists athlete_id uuid;
alter table public.athlete_organizations add column if not exists athlete_id uuid;
alter table public.recovery_templates add column if not exists athlete_id uuid;
alter table public.recovery_template_completions add column if not exists athlete_id uuid;

create or replace function private.resolve_legacy_athlete_id(target_user_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select membership.athlete_id
  from public.athlete_memberships membership
  where membership.user_id = target_user_id
    and membership.status = 'active'
    and membership.relationship_role = 'athlete'
  order by membership.created_at
  limit 1;
$$;

revoke all on function private.resolve_legacy_athlete_id(uuid) from public, anon, authenticated;
grant execute on function private.resolve_legacy_athlete_id(uuid) to service_role;

insert into public.athlete_sports select * from public.athlete_activities on conflict do nothing;
insert into public.training_events select (jsonb_populate_record(null::public.training_events, to_jsonb(source) || jsonb_build_object('athlete_id', private.resolve_legacy_athlete_id(source.user_id)))).* from public.schedule_events source on conflict do nothing;
insert into public.pre_event_check_ins select (jsonb_populate_record(null::public.pre_event_check_ins, to_jsonb(source) || jsonb_build_object('athlete_id', private.resolve_legacy_athlete_id(source.user_id)))).* from public.check_ins source on conflict do nothing;
insert into public.post_event_reviews select (jsonb_populate_record(null::public.post_event_reviews, to_jsonb(source) || jsonb_build_object('athlete_id', private.resolve_legacy_athlete_id(source.user_id)))).* from public.training_checkouts source on conflict do nothing;
insert into public.health_concerns select (jsonb_populate_record(null::public.health_concerns, to_jsonb(source) || jsonb_build_object('athlete_id', private.resolve_legacy_athlete_id(source.user_id)))).* from public.pain_issues source on conflict do nothing;
insert into public.daily_wellness_entries select (jsonb_populate_record(null::public.daily_wellness_entries, to_jsonb(source) || jsonb_build_object('athlete_id', private.resolve_legacy_athlete_id(source.user_id)))).* from public.daily_wellness source on conflict do nothing;
insert into public.athlete_organizations select (jsonb_populate_record(null::public.athlete_organizations, to_jsonb(source) || jsonb_build_object('athlete_id', private.resolve_legacy_athlete_id(source.user_id)))).* from public.athlete_associations source on conflict do nothing;
insert into public.recovery_templates select (jsonb_populate_record(null::public.recovery_templates, to_jsonb(source) || jsonb_build_object('athlete_id', private.resolve_legacy_athlete_id(source.user_id)))).* from public.saved_recovery_routines source on conflict do nothing;
insert into public.recovery_template_completions select (jsonb_populate_record(null::public.recovery_template_completions, to_jsonb(source) || jsonb_build_object('athlete_id', private.resolve_legacy_athlete_id(source.user_id)))).* from public.recovery_routine_completions source on conflict do nothing;
insert into public.readiness_assessments select * from public.recommendations on conflict do nothing;
insert into public.athlete_metric_baselines select * from public.athlete_baselines on conflict do nothing;

alter table public.training_events alter column athlete_id set not null;
alter table public.pre_event_check_ins alter column athlete_id set not null;
alter table public.post_event_reviews alter column athlete_id set not null;
alter table public.health_concerns alter column athlete_id set not null;
alter table public.daily_wellness_entries alter column athlete_id set not null;
alter table public.athlete_organizations alter column athlete_id set not null;
alter table public.recovery_templates alter column athlete_id set not null;
alter table public.recovery_template_completions alter column athlete_id set not null;

alter table public.training_events add constraint training_events_athlete_id_fkey foreign key (athlete_id) references public.athletes(id) on delete cascade;
alter table public.pre_event_check_ins add constraint pre_event_check_ins_athlete_id_fkey foreign key (athlete_id) references public.athletes(id) on delete cascade;
alter table public.post_event_reviews add constraint post_event_reviews_athlete_id_fkey foreign key (athlete_id) references public.athletes(id) on delete cascade;
alter table public.health_concerns add constraint health_concerns_athlete_id_fkey foreign key (athlete_id) references public.athletes(id) on delete cascade;
alter table public.daily_wellness_entries add constraint daily_wellness_entries_athlete_id_fkey foreign key (athlete_id) references public.athletes(id) on delete cascade;
alter table public.athlete_organizations add constraint athlete_organizations_athlete_id_fkey foreign key (athlete_id) references public.athletes(id) on delete cascade;
alter table public.recovery_templates add constraint recovery_templates_athlete_id_fkey foreign key (athlete_id) references public.athletes(id) on delete cascade;
alter table public.recovery_template_completions add constraint recovery_template_completions_athlete_id_fkey foreign key (athlete_id) references public.athletes(id) on delete cascade;

create index if not exists training_events_athlete_idx on public.training_events (athlete_id, event_date desc);
create index if not exists pre_event_check_ins_athlete_idx on public.pre_event_check_ins (athlete_id, check_in_date desc);
create index if not exists post_event_reviews_athlete_idx on public.post_event_reviews (athlete_id, session_date desc);
create index if not exists health_concerns_athlete_idx on public.health_concerns (athlete_id, created_at desc);
create index if not exists daily_wellness_entries_athlete_idx on public.daily_wellness_entries (athlete_id, wellness_date desc);
create index if not exists athlete_organizations_athlete_idx on public.athlete_organizations (athlete_id, created_at desc);
create index if not exists recovery_templates_athlete_idx on public.recovery_templates (athlete_id, created_at desc);
create index if not exists recovery_template_completions_athlete_idx on public.recovery_template_completions (athlete_id, completed_at desc);

alter table public.athlete_sports enable row level security;
alter table public.training_events enable row level security;
alter table public.pre_event_check_ins enable row level security;
alter table public.post_event_reviews enable row level security;
alter table public.health_concerns enable row level security;
alter table public.daily_wellness_entries enable row level security;
alter table public.athlete_organizations enable row level security;
alter table public.recovery_templates enable row level security;
alter table public.recovery_template_completions enable row level security;
alter table public.readiness_assessments enable row level security;
alter table public.athlete_metric_baselines enable row level security;

create policy "Athletes manage athlete sports" on public.athlete_sports for all to authenticated using (private.has_athlete_access(athlete_id, 'profile', 'athlete')) with check (private.has_athlete_access(athlete_id, 'profile', 'athlete'));
create policy "Athletes manage training events" on public.training_events for all to authenticated using (private.has_athlete_access(athlete_id, 'schedule', 'athlete')) with check (private.has_athlete_access(athlete_id, 'schedule', 'athlete'));
create policy "Athletes manage pre event check ins" on public.pre_event_check_ins for all to authenticated using (private.has_athlete_access(athlete_id, 'health', 'athlete')) with check (private.has_athlete_access(athlete_id, 'health', 'athlete'));
create policy "Athletes manage post event reviews" on public.post_event_reviews for all to authenticated using (private.has_athlete_access(athlete_id, 'health', 'athlete')) with check (private.has_athlete_access(athlete_id, 'health', 'athlete'));
create policy "Athletes manage health concerns" on public.health_concerns for all to authenticated using (private.has_athlete_access(athlete_id, 'health', 'athlete')) with check (private.has_athlete_access(athlete_id, 'health', 'athlete'));
create policy "Athletes manage wellness entries" on public.daily_wellness_entries for all to authenticated using (private.has_athlete_access(athlete_id, 'health', 'athlete')) with check (private.has_athlete_access(athlete_id, 'health', 'athlete'));
create policy "Athletes manage organizations" on public.athlete_organizations for all to authenticated using (private.has_athlete_access(athlete_id, 'profile', 'athlete')) with check (private.has_athlete_access(athlete_id, 'profile', 'athlete'));
create policy "Athletes manage recovery templates" on public.recovery_templates for all to authenticated using (private.has_athlete_access(athlete_id, 'health', 'athlete')) with check (private.has_athlete_access(athlete_id, 'health', 'athlete'));
create policy "Athletes manage recovery completions" on public.recovery_template_completions for all to authenticated using (private.has_athlete_access(athlete_id, 'health', 'athlete')) with check (private.has_athlete_access(athlete_id, 'health', 'athlete'));
create policy "Athletes read readiness assessments" on public.readiness_assessments for select to authenticated using (private.has_athlete_access(athlete_id, 'health', 'athlete'));
create policy "Athletes read metric baselines" on public.athlete_metric_baselines for select to authenticated using (private.has_athlete_access(athlete_id, 'health', 'athlete'));

revoke all on public.athlete_sports, public.training_events,
  public.pre_event_check_ins, public.post_event_reviews, public.health_concerns,
  public.daily_wellness_entries, public.athlete_organizations,
  public.recovery_templates, public.recovery_template_completions,
  public.readiness_assessments, public.athlete_metric_baselines
from public, anon;

grant select, insert, update, delete on public.athlete_sports,
  public.training_events, public.pre_event_check_ins, public.post_event_reviews,
  public.health_concerns, public.daily_wellness_entries,
  public.athlete_organizations, public.recovery_templates,
  public.recovery_template_completions
to authenticated;

grant select on public.readiness_assessments, public.athlete_metric_baselines
to authenticated;

create table if not exists public.athlete_metric_samples (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  metric_code text not null check (metric_code in (
    'hrv_rmssd_ms', 'resting_heart_rate_bpm', 'sleep_duration_minutes',
    'sleep_start', 'sleep_end', 'respiratory_rate_bpm',
    'temperature_deviation_c', 'spo2_percent', 'workout_duration_minutes',
    'session_rpe', 'external_workload'
  )),
  numeric_value numeric,
  text_value text,
  unit_code text not null,
  observed_at timestamptz not null,
  source_provider text not null check (source_provider in (
    'manual', 'apple_health', 'health_connect', 'whoop', 'garmin', 'oura', 'coros'
  )),
  source_record_id text,
  measurement_quality text not null default 'unknown'
    check (measurement_quality in ('unknown', 'low', 'moderate', 'high')),
  measurement_conditions jsonb not null default '{}'::jsonb,
  ingested_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint athlete_metric_samples_value_check check (
    (numeric_value is not null and text_value is null)
    or (numeric_value is null and text_value is not null)
  )
);

create unique index if not exists athlete_metric_samples_provider_record_idx
  on public.athlete_metric_samples (athlete_id, source_provider, source_record_id, metric_code)
  where source_record_id is not null;
create index if not exists athlete_metric_samples_lookup_idx
  on public.athlete_metric_samples (athlete_id, metric_code, observed_at desc);

create table if not exists public.data_source_connections (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  provider text not null check (provider in (
    'apple_health', 'health_connect', 'whoop', 'garmin', 'oura', 'coros'
  )),
  connection_status text not null default 'available' check (connection_status in (
    'available', 'connected', 'paused', 'permission_expired', 'sync_problem', 'not_supported', 'revoked'
  )),
  enabled_for_guidance boolean not null default false,
  granted_scopes text[] not null default '{}'::text[],
  available_capabilities text[] not null default '{}'::text[],
  provider_account_reference text,
  last_synced_at timestamptz,
  last_error_code text,
  connected_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (athlete_id, provider)
);

create index if not exists data_source_connections_athlete_idx
  on public.data_source_connections (athlete_id, connection_status);

create table if not exists public.data_sync_runs (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  data_source_connection_id uuid not null references public.data_source_connections(id) on delete cascade,
  sync_status text not null check (sync_status in ('queued', 'running', 'succeeded', 'partial', 'failed')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  records_received integer not null default 0 check (records_received >= 0),
  records_accepted integer not null default 0 check (records_accepted >= 0),
  records_rejected integer not null default 0 check (records_rejected >= 0),
  error_code text,
  created_at timestamptz not null default now()
);

create index if not exists data_sync_runs_connection_idx
  on public.data_sync_runs (data_source_connection_id, started_at desc);
create index if not exists data_sync_runs_athlete_idx
  on public.data_sync_runs (athlete_id, started_at desc);

create table if not exists public.data_quality_events (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  athlete_metric_sample_id uuid references public.athlete_metric_samples(id) on delete cascade,
  data_sync_run_id uuid references public.data_sync_runs(id) on delete cascade,
  quality_code text not null,
  severity text not null check (severity in ('info', 'warning', 'rejected')),
  detail text not null default '',
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint data_quality_events_source_check check (
    athlete_metric_sample_id is not null or data_sync_run_id is not null
  )
);

create index if not exists data_quality_events_athlete_idx
  on public.data_quality_events (athlete_id, observed_at desc);
create index if not exists data_quality_events_metric_sample_idx
  on public.data_quality_events (athlete_metric_sample_id);
create index if not exists data_quality_events_sync_run_idx
  on public.data_quality_events (data_sync_run_id);

create table if not exists public.readiness_domain_results (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  readiness_assessment_id uuid not null,
  domain_code text not null check (domain_code in (
    'sleep', 'physiology', 'subjective', 'musculoskeletal', 'load', 'resources', 'health'
  )),
  domain_state text not null check (domain_state in (
    'unknown', 'supportive', 'slightly_compromised', 'substantially_compromised'
  )),
  contribution numeric not null default 0,
  confidence numeric not null check (confidence between 0 and 1),
  metric_ids text[] not null default '{}'::text[],
  source_record_ids uuid[] not null default '{}'::uuid[],
  calculation_version text not null,
  limitation text not null,
  result_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (readiness_assessment_id, domain_code)
);

create index if not exists readiness_domain_results_athlete_idx
  on public.readiness_domain_results (athlete_id, created_at desc);

create table if not exists public.coaching_plans (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  readiness_assessment_id uuid not null,
  idempotency_key text not null,
  plan_status text not null default 'active' check (plan_status in ('active', 'superseded', 'expired')),
  schema_version integer not null,
  policy_version text not null,
  evidence_version text not null,
  prompt_version text,
  provider text,
  provider_version text,
  action_horizons jsonb not null,
  explanation text not null default '',
  plan_json jsonb not null,
  generated_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists readiness_assessments_id_athlete_idx on public.readiness_assessments (id, athlete_id);
create unique index if not exists coaching_plans_id_athlete_idx on public.coaching_plans (id, athlete_id);
create unique index if not exists coaching_plans_idempotency_idx on public.coaching_plans (idempotency_key);

alter table public.readiness_domain_results
  add constraint readiness_domain_results_assessment_owner_fk
  foreign key (readiness_assessment_id, athlete_id)
  references public.readiness_assessments (id, athlete_id) on delete cascade;

alter table public.coaching_plans
  add constraint coaching_plans_assessment_owner_fk
  foreign key (readiness_assessment_id, athlete_id)
  references public.readiness_assessments (id, athlete_id) on delete cascade;

create index if not exists coaching_plans_assessment_idx
  on public.coaching_plans (readiness_assessment_id, generated_at desc);
create index if not exists coaching_plans_athlete_idx
  on public.coaching_plans (athlete_id, generated_at desc);

create table if not exists public.coaching_plan_feedback (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  coaching_plan_id uuid not null,
  usefulness text not null check (usefulness in ('helpful', 'neutral', 'not_helpful')),
  followed_action boolean,
  later_response text check (later_response in ('better', 'unchanged', 'worse')),
  comment text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (athlete_id, coaching_plan_id)
);

alter table public.coaching_plan_feedback
  add constraint coaching_plan_feedback_owner_fk
  foreign key (coaching_plan_id, athlete_id)
  references public.coaching_plans (id, athlete_id) on delete cascade;

create index if not exists coaching_plan_feedback_plan_owner_idx
  on public.coaching_plan_feedback (coaching_plan_id, athlete_id);

create table if not exists private.integration_credentials (
  id uuid primary key default gen_random_uuid(),
  data_source_connection_id uuid not null unique references public.data_source_connections(id) on delete cascade,
  vault_secret_id uuid not null,
  provider_account_hash text,
  token_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists private.provider_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_event_id text not null,
  event_type text not null,
  payload_snapshot jsonb not null default '{}'::jsonb,
  processing_status text not null default 'received' check (processing_status in ('received', 'processed', 'rejected', 'failed')),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, provider_event_id)
);

create table if not exists private.recommendation_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  primary key (user_id, window_started_at)
);

create table if not exists private.recommendation_operations (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid references public.athletes(id) on delete cascade,
  correlation_id uuid not null,
  operation_status text not null check (operation_status in ('succeeded', 'deterministic_fallback', 'failed')),
  provider_version text,
  policy_version text not null,
  validation_errors jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists recommendation_operations_athlete_idx
  on private.recommendation_operations (athlete_id, created_at desc);

revoke all on private.integration_credentials, private.provider_events,
  private.recommendation_rate_limits, private.recommendation_operations
from public, anon, authenticated;
grant select, insert, update, delete on private.integration_credentials,
  private.provider_events, private.recommendation_rate_limits,
  private.recommendation_operations
to service_role;

alter table public.athlete_metric_samples enable row level security;
alter table public.data_source_connections enable row level security;
alter table public.data_sync_runs enable row level security;
alter table public.data_quality_events enable row level security;
alter table public.readiness_domain_results enable row level security;
alter table public.coaching_plans enable row level security;
alter table public.coaching_plan_feedback enable row level security;

create policy "Athletes read metric samples"
on public.athlete_metric_samples for select to authenticated
using (private.has_athlete_access(athlete_id, 'health', 'athlete'));

create policy "Athletes add manual metric samples"
on public.athlete_metric_samples for insert to authenticated
with check (
  source_provider = 'manual'
  and private.has_athlete_access(athlete_id, 'health', 'athlete')
);

create policy "Athletes update manual metric samples"
on public.athlete_metric_samples for update to authenticated
using (
  source_provider = 'manual'
  and private.has_athlete_access(athlete_id, 'health', 'athlete')
)
with check (
  source_provider = 'manual'
  and private.has_athlete_access(athlete_id, 'health', 'athlete')
);

create policy "Athletes delete manual metric samples"
on public.athlete_metric_samples for delete to authenticated
using (
  source_provider = 'manual'
  and private.has_athlete_access(athlete_id, 'health', 'athlete')
);

create policy "Athletes read data source connections"
on public.data_source_connections for select to authenticated
using (private.has_athlete_access(athlete_id, 'health', 'athlete'));

create policy "Athletes pause data source guidance"
on public.data_source_connections for update to authenticated
using (
  private.has_athlete_access(athlete_id, 'health', 'athlete')
  and connection_status in ('connected', 'paused', 'permission_expired', 'sync_problem')
)
with check (
  private.has_athlete_access(athlete_id, 'health', 'athlete')
  and connection_status in ('connected', 'paused', 'permission_expired', 'sync_problem')
);

create policy "Athletes read data sync runs"
on public.data_sync_runs for select to authenticated
using (private.has_athlete_access(athlete_id, 'health', 'athlete'));

create policy "Athletes read data quality events"
on public.data_quality_events for select to authenticated
using (private.has_athlete_access(athlete_id, 'health', 'athlete'));

create policy "Athletes read readiness domains"
on public.readiness_domain_results for select to authenticated
using (private.has_athlete_access(athlete_id, 'health', 'athlete'));

create policy "Athletes read coaching plans"
on public.coaching_plans for select to authenticated
using (private.has_athlete_access(athlete_id, 'health', 'athlete'));

create policy "Athletes add coaching plans for owned assessments"
on public.coaching_plans for insert to authenticated
with check (
  private.has_athlete_access(athlete_id, 'health', 'athlete')
  and exists (
    select 1 from public.readiness_assessments assessment
    where assessment.id = readiness_assessment_id
      and assessment.athlete_id = coaching_plans.athlete_id
  )
);

create policy "Athletes manage coaching plan feedback"
on public.coaching_plan_feedback for all to authenticated
using (private.has_athlete_access(athlete_id, 'health', 'athlete'))
with check (private.has_athlete_access(athlete_id, 'health', 'athlete'));

revoke all on public.athlete_metric_samples, public.data_source_connections,
  public.data_sync_runs, public.data_quality_events,
  public.readiness_domain_results, public.coaching_plans,
  public.coaching_plan_feedback
from public, anon;

grant select, insert, update, delete on public.athlete_metric_samples,
  public.coaching_plan_feedback
to authenticated;

grant select on public.data_source_connections to authenticated;
grant update (connection_status, enabled_for_guidance, updated_at)
  on public.data_source_connections to authenticated;

grant select on public.data_sync_runs, public.data_quality_events,
  public.readiness_domain_results, public.coaching_plans
to authenticated;

grant insert on public.coaching_plans to authenticated;

grant select, insert, update, delete on public.athlete_metric_samples,
  public.data_source_connections, public.data_sync_runs,
  public.data_quality_events, public.readiness_domain_results,
  public.coaching_plans, public.coaching_plan_feedback
to service_role;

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
    coalesce((p_plan ->> 'schemaVersion')::integer, 1),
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
