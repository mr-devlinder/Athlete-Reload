-- Repair confirmed production drift without discarding existing athlete data.

-- The public checkout wrapper is SECURITY INVOKER and delegates to this
-- ownership-validating base function, so the caller needs execute on both.
grant execute on function public.save_checkout_with_pain_reports_base(jsonb, jsonb, uuid) to authenticated;
revoke execute on function public.save_checkout_with_pain_reports_base(jsonb, jsonb, uuid) from anon, public;

-- Schema v3 has one canonical safety status. The update is currently a no-op in
-- production, but makes this migration safe if a legacy row appears elsewhere.
update public.recommendations
set status = 'stop_and_seek_help'
where status = 'stop_and_check';

alter table public.recommendations
  drop constraint if exists recommendations_status_check;
alter table public.recommendations
  add constraint recommendations_status_check
  check (status in ('ready', 'adjust', 'limit', 'stop_and_seek_help'));

-- Reassert the 16+ product boundary that is present in the application contract
-- but absent from the connected production schema. Existing records are retained.
alter table public.athlete_profiles
  add column if not exists product_access_status text not null default 'active';

alter table public.athlete_profiles
  drop constraint if exists athlete_profiles_product_access_status_check;
alter table public.athlete_profiles
  add constraint athlete_profiles_product_access_status_check
  check (product_access_status in ('active', 'age_remediation_required'));

update public.athlete_profiles
set product_access_status = 'age_remediation_required'
where age_years is not null and age_years < 16;

alter table public.athlete_profiles
  drop constraint if exists athlete_profiles_product_age_check;
alter table public.athlete_profiles
  add constraint athlete_profiles_product_age_check
  check (age_years is null or age_years >= 16) not valid;

-- Cover foreign-key lookups/deletes identified by the live performance advisor.
create index if not exists pain_reports_related_event_idx on public.pain_reports (related_event_id);
create index if not exists recovery_plans_next_event_idx on public.recovery_plans (next_event_id);
create index if not exists recovery_plans_source_checkout_idx on public.recovery_plans (source_checkout_id);
create index if not exists recovery_plans_source_event_idx on public.recovery_plans (source_event_id);
create index if not exists recovery_routine_completions_associated_event_idx on public.recovery_routine_completions (associated_event_id);
create index if not exists routine_pain_events_routine_completion_idx on public.routine_pain_events (routine_completion_id);
create index if not exists routine_pain_events_routine_idx on public.routine_pain_events (routine_id);
create index if not exists routine_pain_events_source_checkout_idx on public.routine_pain_events (source_checkout_id);
create index if not exists schedule_events_template_source_idx on public.schedule_events (template_source_id);

comment on constraint athlete_profiles_product_age_check on public.athlete_profiles is
  'New and updated profiles must be 16+. NOT VALID preserves any legacy records for explicit remediation.';
