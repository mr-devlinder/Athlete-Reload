-- Where a picked place is, so event details can show it on a map. Typed places have none.
alter table public.schedule_events
  add column if not exists location_lat double precision,
  add column if not exists location_lon double precision;
do $$ begin
  alter table public.schedule_events add constraint schedule_events_location_point_check
    check ((location_lat is null) = (location_lon is null) and location_lat between -90 and 90 and location_lon between -180 and 180);
exception when duplicate_object then null; end $$;

-- Tournament games keep them too. Everything else in this function is unchanged.
create or replace function public.save_tournament_with_games(p_tournament jsonb, p_games jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  tournament_row public.tournaments;
  game jsonb;
  game_row public.schedule_events;
  saved_games jsonb := '[]'::jsonb;
  incoming_ids uuid[] := '{}';
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  if nullif(p_tournament->>'id', '') is null then
    insert into public.tournaments (user_id, name, association, start_date, end_date, location, notes, updated_at)
    values (auth.uid(), p_tournament->>'name', coalesce(p_tournament->>'association', 'Personal'),
      (p_tournament->>'start_date')::date, (p_tournament->>'end_date')::date,
      coalesce(p_tournament->>'location', ''), coalesce(p_tournament->>'notes', ''), now())
    returning * into tournament_row;
  else
    update public.tournaments set
      name = p_tournament->>'name', association = coalesce(p_tournament->>'association', 'Personal'),
      start_date = (p_tournament->>'start_date')::date, end_date = (p_tournament->>'end_date')::date,
      location = coalesce(p_tournament->>'location', ''), notes = coalesce(p_tournament->>'notes', ''), updated_at = now()
    where id = (p_tournament->>'id')::uuid and user_id = auth.uid()
    returning * into tournament_row;
    if tournament_row.id is null then raise exception 'Tournament not found'; end if;
  end if;

  for game in select value from jsonb_array_elements(coalesce(p_games, '[]'::jsonb)) loop
    if nullif(game->>'id', '') is not null then
      incoming_ids := array_append(incoming_ids, (game->>'id')::uuid);
      update public.schedule_events set
        event_date = (game->>'event_date')::date, title = coalesce(game->>'title', 'Game'), event_type = coalesce(nullif(game->>'event_type', ''), 'Game'),
        event_subtype = coalesce(game->>'event_subtype', event_subtype), activity_key = coalesce(game->>'activity_key', activity_key),
        load_level = coalesce(game->>'load_level', 'High'), event_time = coalesce(game->>'event_time', ''),
        note = coalesce(game->>'note', ''), availability = coalesce(game->>'availability', 'Required'),
        opponent = coalesce(game->>'opponent', ''), venue = coalesce(game->>'venue', ''),
        association = coalesce(game->>'association', 'Personal'), expected_duration = coalesce((game->>'expected_duration')::integer, 60),
        surface = coalesce(game->>'surface', 'Grass'), environment = coalesce(game->>'environment', 'Outdoor'),
        location = coalesce(game->>'location', ''), location_lat = (game->>'location_lat')::double precision,
        location_lon = (game->>'location_lon')::double precision, planned_minutes = nullif(game->>'planned_minutes', '')::integer,
        tournament_id = tournament_row.id, sport_workload = coalesce(game->'sport_workload', '{}'::jsonb), updated_at = now()
      where id = (game->>'id')::uuid and user_id = auth.uid() and tournament_id = tournament_row.id
      returning * into game_row;
      if game_row.id is null then raise exception 'Tournament game not found'; end if;
    else
      insert into public.schedule_events (
        user_id, event_date, title, event_type, load_level, event_time, note, availability, opponent, venue,
        association, expected_duration, surface, environment, location, location_lat, location_lon, planned_minutes, tournament_id, sport_workload,
        event_subtype, activity_key, activity_kind, updated_at
      ) values (
        auth.uid(), (game->>'event_date')::date, coalesce(game->>'title', 'Game'), coalesce(nullif(game->>'event_type', ''), 'Game'), coalesce(game->>'load_level', 'High'),
        coalesce(game->>'event_time', ''), coalesce(game->>'note', ''), coalesce(game->>'availability', 'Required'),
        coalesce(game->>'opponent', ''), coalesce(game->>'venue', ''), coalesce(game->>'association', 'Personal'),
        coalesce((game->>'expected_duration')::integer, 60), coalesce(game->>'surface', 'Grass'),
        coalesce(game->>'environment', 'Outdoor'), coalesce(game->>'location', ''),
        (game->>'location_lat')::double precision, (game->>'location_lon')::double precision, nullif(game->>'planned_minutes', '')::integer,
        tournament_row.id, coalesce(game->'sport_workload', '{}'::jsonb),
        coalesce(game->>'event_subtype', ''), coalesce(game->>'activity_key', ''), 'competition', now()
      ) returning * into game_row;
      incoming_ids := array_append(incoming_ids, game_row.id);
    end if;
    saved_games := saved_games || to_jsonb(game_row);
  end loop;

  delete from public.pain_reports where user_id = auth.uid() and (
    (source_type = 'check_in' and source_id in (
      select id from public.check_ins where user_id = auth.uid() and schedule_event_id in (
        select id from public.schedule_events where user_id = auth.uid() and tournament_id = tournament_row.id and not (id = any(incoming_ids))
      )
    )) or
    (source_type = 'checkout' and source_id in (
      select id from public.training_checkouts where user_id = auth.uid() and schedule_event_id in (
        select id from public.schedule_events where user_id = auth.uid() and tournament_id = tournament_row.id and not (id = any(incoming_ids))
      )
    ))
  );
  delete from public.check_ins where user_id = auth.uid() and schedule_event_id in (
    select id from public.schedule_events where user_id = auth.uid() and tournament_id = tournament_row.id and not (id = any(incoming_ids))
  );
  delete from public.training_checkouts where user_id = auth.uid() and schedule_event_id in (
    select id from public.schedule_events where user_id = auth.uid() and tournament_id = tournament_row.id and not (id = any(incoming_ids))
  );
  delete from public.schedule_events
  where user_id = auth.uid() and tournament_id = tournament_row.id
    and not (id = any(incoming_ids));

  return jsonb_build_object('tournament', to_jsonb(tournament_row), 'games', saved_games);
end;
$$;
