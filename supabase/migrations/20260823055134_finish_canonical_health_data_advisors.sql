-- Finish the canonical health-data rollout by covering composite ownership
-- foreign keys and avoiding duplicate SELECT policy evaluation.

create index if not exists coaching_plans_assessment_owner_idx
  on public.coaching_plans (readiness_assessment_id, athlete_id);

create index if not exists readiness_domain_results_assessment_owner_idx
  on public.readiness_domain_results (readiness_assessment_id, athlete_id);

drop policy if exists "Athletes manage baselines" on public.athlete_baselines;

create policy "Athletes insert baselines"
  on public.athlete_baselines
  for insert
  to authenticated
  with check (private.has_athlete_access(athlete_id, 'history', 'athlete'));

create policy "Athletes update baselines"
  on public.athlete_baselines
  for update
  to authenticated
  using (private.has_athlete_access(athlete_id, 'history', 'athlete'))
  with check (private.has_athlete_access(athlete_id, 'history', 'athlete'));

create policy "Athletes delete baselines"
  on public.athlete_baselines
  for delete
  to authenticated
  using (private.has_athlete_access(athlete_id, 'history', 'athlete'));

drop policy if exists "Athletes manage insights" on public.athlete_insights;

create policy "Athletes insert insights"
  on public.athlete_insights
  for insert
  to authenticated
  with check (private.has_athlete_access(athlete_id, 'history', 'athlete'));

create policy "Athletes update insights"
  on public.athlete_insights
  for update
  to authenticated
  using (private.has_athlete_access(athlete_id, 'history', 'athlete'))
  with check (private.has_athlete_access(athlete_id, 'history', 'athlete'));

create policy "Athletes delete insights"
  on public.athlete_insights
  for delete
  to authenticated
  using (private.has_athlete_access(athlete_id, 'history', 'athlete'));

drop policy if exists "Owners manage memberships" on public.athlete_memberships;

create policy "Owners insert memberships"
  on public.athlete_memberships
  for insert
  to authenticated
  with check (private.is_athlete_owner(athlete_id));

create policy "Owners update memberships"
  on public.athlete_memberships
  for update
  to authenticated
  using (private.is_athlete_owner(athlete_id))
  with check (private.is_athlete_owner(athlete_id));

create policy "Owners delete memberships"
  on public.athlete_memberships
  for delete
  to authenticated
  using (private.is_athlete_owner(athlete_id));
