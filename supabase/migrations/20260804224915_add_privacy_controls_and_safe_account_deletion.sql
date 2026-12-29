alter table public.privacy_preferences
  add column if not exists ai_personalization_enabled boolean not null default true;

alter table public.verified_foods
  drop constraint if exists verified_foods_verified_by_fkey;

alter table public.verified_foods
  add constraint verified_foods_verified_by_fkey
  foreign key (verified_by) references auth.users(id) on delete set null;
