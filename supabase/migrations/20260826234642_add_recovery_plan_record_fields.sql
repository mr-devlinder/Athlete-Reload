-- Keep the living recovery-plan record aligned with the application contract.
-- Column and index names follow lower_snake_case; the unique ownership key is
-- (user_id, input_signature), which also supports idempotent upserts.

alter table public.recovery_plans
  add column if not exists record_type text not null default 'recovery_plan',
  add column if not exists plan_version text not null default '1',
  add column if not exists completed_actions jsonb not null default '[]'::jsonb,
  add column if not exists dismissed_actions jsonb not null default '[]'::jsonb;

alter table public.recovery_plans
  drop constraint if exists recovery_plans_record_type_check;

alter table public.recovery_plans
  add constraint recovery_plans_record_type_check
  check (record_type = 'recovery_plan');
