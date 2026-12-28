drop policy if exists "Users can read own schedule events" on public.schedule_events;
create policy "Users can read own schedule events"
on public.schedule_events for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own schedule events" on public.schedule_events;
create policy "Users can insert own schedule events"
on public.schedule_events for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own schedule events" on public.schedule_events;
create policy "Users can update own schedule events"
on public.schedule_events for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own schedule events" on public.schedule_events;
create policy "Users can delete own schedule events"
on public.schedule_events for delete
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can read own check ins" on public.check_ins;
create policy "Users can read own check ins"
on public.check_ins for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own check ins" on public.check_ins;
create policy "Users can insert own check ins"
on public.check_ins for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own check ins" on public.check_ins;
create policy "Users can delete own check ins"
on public.check_ins for delete
to authenticated
using ((select auth.uid()) = user_id);
