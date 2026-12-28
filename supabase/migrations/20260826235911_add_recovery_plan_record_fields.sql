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
