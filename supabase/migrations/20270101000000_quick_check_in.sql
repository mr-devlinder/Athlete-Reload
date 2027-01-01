-- The shorter check-in asks how ready the athlete feels instead of how tired they are,
-- and the shorter checkout no longer asks how the session compared with normal.
alter table public.check_ins
  add column if not exists ready integer check (ready between 1 and 5),
  alter column fatigue drop not null;

alter table public.training_checkouts
  alter column performance_rating drop not null,
  alter column performance_rating drop default;

-- The public function wraps this one, so its pain clean-up stays as it is.
create or replace function public.save_checkin_with_pain_reports_base(
  p_check_in jsonb,
  p_pain_reports jsonb default '[]'::jsonb,
  p_check_in_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  saved public.check_ins;
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  if p_check_in_id is not null and not exists (select 1 from public.check_ins where id = p_check_in_id and user_id = current_user_id) then
    raise exception 'Check-in not found';
  end if;
  if nullif(p_check_in->>'schedule_event_id', '') is not null and not exists (
    select 1 from public.schedule_events where id = (p_check_in->>'schedule_event_id')::uuid and user_id = current_user_id
  ) then raise exception 'Schedule event not found'; end if;

  if p_check_in_id is null then
    insert into public.check_ins (
      user_id, affected_movement, check_in_date, check_in_type, energy, event_time, fatigue,
      illness_symptoms, leg_heaviness, hurts_when, hydration, hydration_ml, injury_type, notes,
      pain, pain_details, pain_map, pain_trend, pain_location, pain_type, planned_intensity,
      recommendation_json, recovery_actions, schedule_event_id, score, session_title, session_type,
      sleep, sleep_quality, soreness, stress, yesterday_load, expected_difficulty, ready
    ) values (
      current_user_id, p_check_in->>'affected_movement', (p_check_in->>'check_in_date')::date,
      p_check_in->>'check_in_type', (p_check_in->>'energy')::integer, p_check_in->>'event_time',
      (p_check_in->>'fatigue')::integer, p_check_in->>'illness_symptoms', (p_check_in->>'leg_heaviness')::integer,
      p_check_in->>'hurts_when', p_check_in->>'hydration', (p_check_in->>'hydration_ml')::numeric,
      p_check_in->>'injury_type', coalesce(p_check_in->>'notes', ''), (p_check_in->>'pain')::integer,
      coalesce(p_check_in->'pain_details', '{}'::jsonb), coalesce(p_check_in->'pain_map', '{}'::jsonb),
      p_check_in->>'pain_trend', p_check_in->>'pain_location', p_check_in->>'pain_type',
      p_check_in->>'planned_intensity', p_check_in->'recommendation_json', coalesce(p_check_in->'recovery_actions', '[]'::jsonb),
      nullif(p_check_in->>'schedule_event_id', '')::uuid, round((p_check_in->>'score')::numeric)::integer,
      p_check_in->>'session_title', p_check_in->>'session_type', (p_check_in->>'sleep')::numeric,
      (p_check_in->>'sleep_quality')::integer, (p_check_in->>'soreness')::integer, p_check_in->>'stress',
      p_check_in->>'yesterday_load', (p_check_in->>'expected_difficulty')::integer,
      (p_check_in->>'ready')::integer
    ) returning * into saved;
  else
    update public.check_ins set
      affected_movement=p_check_in->>'affected_movement', check_in_date=(p_check_in->>'check_in_date')::date,
      check_in_type=p_check_in->>'check_in_type', energy=(p_check_in->>'energy')::integer,
      event_time=p_check_in->>'event_time', fatigue=(p_check_in->>'fatigue')::integer,
      illness_symptoms=p_check_in->>'illness_symptoms', leg_heaviness=(p_check_in->>'leg_heaviness')::integer,
      hurts_when=p_check_in->>'hurts_when', hydration=p_check_in->>'hydration', hydration_ml=(p_check_in->>'hydration_ml')::numeric,
      injury_type=p_check_in->>'injury_type', notes=coalesce(p_check_in->>'notes',''), pain=(p_check_in->>'pain')::integer,
      pain_details=coalesce(p_check_in->'pain_details','{}'::jsonb), pain_map=coalesce(p_check_in->'pain_map','{}'::jsonb),
      pain_trend=p_check_in->>'pain_trend', pain_location=p_check_in->>'pain_location', pain_type=p_check_in->>'pain_type',
      planned_intensity=p_check_in->>'planned_intensity', recommendation_json=p_check_in->'recommendation_json',
      recovery_actions=coalesce(p_check_in->'recovery_actions','[]'::jsonb), schedule_event_id=nullif(p_check_in->>'schedule_event_id','')::uuid,
      score=round((p_check_in->>'score')::numeric)::integer, session_title=p_check_in->>'session_title', session_type=p_check_in->>'session_type',
      sleep=(p_check_in->>'sleep')::numeric, sleep_quality=(p_check_in->>'sleep_quality')::integer,
      soreness=(p_check_in->>'soreness')::integer, stress=p_check_in->>'stress', yesterday_load=p_check_in->>'yesterday_load',
      expected_difficulty=(p_check_in->>'expected_difficulty')::integer,
      ready=(p_check_in->>'ready')::integer
    where id=p_check_in_id and user_id=current_user_id returning * into saved;
    delete from public.pain_reports where user_id=current_user_id and source_type='check_in' and source_id=p_check_in_id;
  end if;

  insert into public.pain_reports (user_id, source_type, source_id, report_date, body_part, side, severity, trigger_movement, notes)
  select current_user_id, 'check_in', saved.id, x.report_date, x.body_part, x.side, x.severity, x.trigger_movement, x.notes
  from jsonb_to_recordset(coalesce(p_pain_reports, '[]'::jsonb)) as x(report_date date, body_part text, side text, severity integer, trigger_movement text, notes text);
  return jsonb_build_object('record', to_jsonb(saved), 'painReports', coalesce((select jsonb_agg(to_jsonb(p)) from public.pain_reports p where p.user_id=current_user_id and p.source_type='check_in' and p.source_id=saved.id), '[]'::jsonb));
end;
$$;
