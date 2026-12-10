begin;

create schema if not exists debate_safety;
revoke all on schema debate_safety from public, anon, authenticated;

-- Strict ISO input also rejects special Postgres dates such as '-infinity'.
create function debate_safety.old_enough(birth_date text) returns boolean
language plpgsql stable set search_path = pg_catalog as $$
begin
  if birth_date is null or birth_date !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return false; end if;
  return birth_date::date between date '1900-01-01' and
    ((now() at time zone 'UTC')::date - interval '16 years')::date;
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;

create function debate_safety.eligible(player uuid) returns boolean
language sql stable security definer set search_path = pg_catalog as $$
  select exists (select from auth.users where id = player
    and raw_app_meta_data->'debate_age_16' = 'true'::jsonb);
$$;

create function public.confirm_debate_age(p_birth_date text) returns void
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if auth.uid() is null or not debate_safety.old_enough(p_birth_date) then
    raise exception 'Imagine Debate is for players aged 16 or older.';
  end if;
  update auth.users set raw_app_meta_data =
    coalesce(raw_app_meta_data,'{}') || '{"debate_age_16":true}'::jsonb where id = auth.uid();
end $$;
revoke all on function public.confirm_debate_age(text) from public, anon;
grant execute on function public.confirm_debate_age(text) to authenticated;

-- Match common abusive terms, contact solicitation and threats on public text.
-- Names also use a compact spelling since spaces are uncommon in handles.
create function debate_safety.check_text(value text, is_name boolean) returns void
language plpgsql immutable set search_path = pg_catalog as $$
declare
  normalized text := lower(normalize(coalesce(value,''), NFKC));
  words text;
begin
  normalized := translate(normalized,'013457@$','oieastas');
  words := regexp_replace(normalized,'[^a-z]+',' ','g');
  if words ~ '(^| )(fuck[a-z]*|shit(head)?|bitch|cunt|kys|nigg(er|a)s?|fagg?ots?|kill yourself|send nudes)( |$)'
     or (is_name and regexp_replace(words,' ','','g') ~ '(fuck|shithead|bitch|cunt|nigger|faggot|sendnudes|killyourself)') then
    raise exception 'Please choose different wording that follows the community rules.';
  end if;
end $$;

create function debate_safety.guard_auth_user() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
declare display_name text := new.raw_user_meta_data->>'username';
begin
  if tg_op = 'INSERT' then
    if not debate_safety.old_enough(new.raw_user_meta_data->>'debate_birth_date') then
      raise exception 'Imagine Debate is for players aged 16 or older.';
    end if;
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data,'{}') || '{"debate_age_16":true}'::jsonb;
  end if;
  new.raw_user_meta_data := new.raw_user_meta_data - 'debate_birth_date';
  if tg_op = 'INSERT' or display_name is distinct from old.raw_user_meta_data->>'username' then
    if display_name is null or length(btrim(display_name)) not between 3 and 20
       or display_name ~ '[[:cntrl:]]' then raise exception 'Choose a username of 3 to 20 characters.'; end if;
    perform debate_safety.check_text(display_name,true);
  end if;
  return new;
end $$;
create trigger debate_signup_guard before insert or update of raw_user_meta_data on auth.users
for each row execute function debate_safety.guard_auth_user();

-- Auth can copy signup metadata into the email identity as well as the user row.
create function debate_safety.strip_identity_birth_date() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  new.identity_data := new.identity_data - 'debate_birth_date';
  return new;
end $$;
create trigger strip_debate_birth_date before insert or update of identity_data on auth.identities
for each row when (new.identity_data ? 'debate_birth_date') execute function debate_safety.strip_identity_birth_date();

create function debate_safety.guard_handle() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  perform debate_safety.check_text(new.handle,true);
  return new;
end $$;
create trigger debate_handle_guard before insert or update of handle on public.social_profiles
for each row execute function debate_safety.guard_handle();

alter table public.debates add column invite_only boolean not null default false;
update public.debates d set invite_only = true
where exists(select from public.social_invites i where i.debate_id = d.id);

-- Only this transaction can create a room and its optional invitation.
revoke insert on public.debates from public, anon, authenticated;
-- The earlier release granted INSERT on these columns explicitly.
revoke insert (id, topic, description, time_per_turn, created_by, status, ranked, format_version)
  on public.debates from public, anon, authenticated;
create policy require_create_room_rpc on public.debates as restrictive for insert to public with check (false);
revoke execute on function public.social_send_invite(uuid,text) from authenticated;
create function public.create_debate_room(p_topic text, p_description text, p_ranked boolean,
  p_format text, p_seconds integer, p_invitee uuid default null) returns text
language plpgsql security definer set search_path = pg_catalog as $$
declare code text; attempt integer;
begin
  if not debate_safety.eligible(auth.uid()) then raise exception 'Confirm you are 16 or older first.'; end if;
  if p_topic is null or length(btrim(p_topic)) not between 1 and 200 or length(p_description)>2000
     or p_seconds is null or p_seconds not in (30,60,120,180,300) or p_ranked is null
     or p_format is null or p_format not in ('classic_v1','open_exchange_v1') then
    raise exception 'Check the topic, description and room options.';
  end if;
  perform debate_safety.check_text(p_topic,false);
  perform debate_safety.check_text(p_description,false);
  perform public.social_limit('create_room',30);
  for attempt in 1..64 loop
    code := (1000 + floor(random()*9000)::integer)::text;
    insert into public.debates(id,topic,description,ranked,format_version,time_per_turn,created_by,status,invite_only)
    values(code,btrim(p_topic),nullif(btrim(p_description),''),p_ranked,p_format,p_seconds,auth.uid(),'waiting',p_invitee is not null)
    on conflict(id) do nothing;
    if found then
      if p_invitee is not null then
        if not debate_safety.eligible(p_invitee) then raise exception 'Invitation unavailable'; end if;
        perform public.social_send_invite(p_invitee,code);
      end if;
      return code;
    end if;
  end loop;
  raise exception 'Could not allocate a room code. Please try again.';
end $$;
revoke all on function public.create_debate_room(text,text,boolean,text,integer,uuid) from public, anon;
grant execute on function public.create_debate_room(text,text,boolean,text,integer,uuid) to authenticated;

create function debate_safety.room_access(d public.debates, player uuid) returns boolean
language sql stable set search_path = pg_catalog as $$
  select debate_safety.eligible(player) and case when d.status = 'waiting' then
    player = d.created_by or (not public.social_is_blocked(d.created_by,player)
      and (not d.invite_only or exists (select from public.social_invites i
        where i.debate_id=d.id and i.sender_id=d.created_by and i.recipient_id=player)))
    else player in (d.for_player_id,d.against_player_id) end;
$$;

create or replace function public.check_debate_code(p_code text) returns table(id text,status text)
language plpgsql volatile security definer set search_path = pg_catalog as $$
begin
  perform public.social_limit('lookup',90);
  return query select d.id,d.status::text from public.debates d
    where d.id=p_code and debate_safety.room_access(d,auth.uid());
end $$;
revoke execute on function public.check_debate_code(text) from public, anon;
grant execute on function public.check_debate_code(text) to authenticated;

-- Service-only admission for an authenticated socket. Misses consume quota too.
create function public.socket_room_access(p_code text, p_player uuid)
returns table(creator uuid, topic text,time_per_turn integer,status text,appraisal_status text,ranked boolean,format_version text,invite_only boolean)
language plpgsql security definer set search_path = pg_catalog as $$
declare attempts integer;
begin
  insert into public.social_rate_limits(user_id,action,uses) values(p_player,'socket_join',1)
  on conflict(user_id,action) do update set
    uses=case when social_rate_limits.window_start < now()-interval '1 minute' then 1 else social_rate_limits.uses+1 end,
    window_start=case when social_rate_limits.window_start < now()-interval '1 minute' then now() else social_rate_limits.window_start end
  returning uses into attempts;
  if attempts > 20 then return; end if;
  return query select d.created_by,d.topic::text,d.time_per_turn::integer,d.status::text,d.appraisal_status::text,d.ranked,d.format_version,d.invite_only
    from public.debates d where d.id=p_code and debate_safety.room_access(d,p_player);
end $$;
revoke all on function public.socket_room_access(text,uuid) from public, anon, authenticated;
grant execute on function public.socket_room_access(text,uuid) to service_role;

create or replace function public.social_guard_debate_start() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
declare guest uuid;
begin
  if new.status='active' and (tg_op='INSERT' or old.status is distinct from new.status) then
    if new.for_player_id is null or new.against_player_id is null or new.created_by is null
       or new.created_by not in (new.for_player_id,new.against_player_id)
       or new.for_player_id = new.against_player_id then raise exception 'Both players and the host must be present.'; end if;
    guest := case when new.created_by=new.for_player_id then new.against_player_id else new.for_player_id end;
    perform public.social_lock_pair(new.created_by,guest);
    if not debate_safety.eligible(new.created_by) or not debate_safety.eligible(guest)
       or public.social_is_blocked(new.created_by,guest) or (new.invite_only and not exists
       (select from public.social_invites where debate_id=new.id and sender_id=new.created_by and recipient_id=guest)) then
      raise exception 'Room unavailable';
    end if;
  end if;
  return new;
end $$;

alter table public.debates drop constraint debates_ended_reason_check,
  add constraint debates_ended_reason_check check (ended_reason in ('ai_judged','forfeit_disconnect','forfeit_left','safety_stop'));
create function debate_safety.close_blocked_rooms() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
begin
  update public.debates set status='completed', ended_reason='safety_stop',
    winning_side=null, rating_applied=true
    where status='active' and ((for_player_id=new.blocker_id and against_player_id=new.blocked_id)
      or (for_player_id=new.blocked_id and against_player_id=new.blocker_id));
  return new;
end $$;
create index debates_active_players on public.debates(for_player_id,against_player_id) where status='active';
update public.debates set status='completed', ended_reason='safety_stop', winning_side=null, rating_applied=true
where status='active' and public.social_is_blocked(for_player_id,against_player_id);
create trigger close_rooms_on_block after insert on public.social_blocks
for each row execute function debate_safety.close_blocked_rooms();

create function debate_safety.guard_message() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
begin
  perform from public.debates where id=new.debate_id::text and status='active'
    and new.sender_id in (for_player_id,against_player_id) for share;
  if not found then raise exception 'The debate has ended.'; end if;
  return new;
end $$;
create trigger active_debate_messages before insert on public.messages
for each row execute function debate_safety.guard_message();

-- Reconcile live sockets with blocks made through another tab or server.
create function public.revoked_room_entries(p_entries jsonb)
returns table(code text, player uuid, stopped boolean)
language sql stable security definer set search_path = pg_catalog as $$
  select e.code,e.player,(d.ended_reason='safety_stop') is true
  from jsonb_to_recordset(p_entries) as e(code text,player uuid)
  join public.debates d on d.id=e.code
  where d.ended_reason='safety_stop' or not debate_safety.room_access(d,e.player);
$$;
revoke all on function public.revoked_room_entries(jsonb) from public, anon, authenticated;
grant execute on function public.revoked_room_entries(jsonb) to service_role;

-- Existing RPC signatures are preserved. Their implementations are private so
-- direct Data API calls go through the same eligibility check as the UI.

alter function public.social_set_profile(text,boolean) set schema debate_safety;
revoke execute on function debate_safety.social_set_profile(text,boolean) from authenticated;
create function public.social_set_profile(p_handle text,p_discoverable boolean) returns text
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if not debate_safety.eligible(auth.uid()) then raise exception 'Confirm you are 16 or older first.'; end if;
  return debate_safety.social_set_profile(p_handle,p_discoverable);
end $$;
revoke all on function public.social_set_profile(text,boolean) from public, anon;
grant execute on function public.social_set_profile(text,boolean) to authenticated;

alter function public.social_get_profile() set schema debate_safety;
revoke execute on function debate_safety.social_get_profile() from authenticated;
create function public.social_get_profile() returns table(handle text,discoverable boolean)
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if not debate_safety.eligible(auth.uid()) then raise exception 'Confirm you are 16 or older first.'; end if;
  return query select * from debate_safety.social_get_profile();
end $$;
revoke all on function public.social_get_profile() from public, anon;
grant execute on function public.social_get_profile() to authenticated;

alter function public.social_search(text) set schema debate_safety;
revoke execute on function debate_safety.social_search(text) from authenticated;
create function public.social_search(p_handle text) returns table(user_id uuid,handle text)
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if not debate_safety.eligible(auth.uid()) then raise exception 'Confirm you are 16 or older first.'; end if;
  return query select found_user.user_id,found_user.handle
    from debate_safety.social_search(p_handle) found_user
    where debate_safety.eligible(found_user.user_id);
end $$;
revoke all on function public.social_search(text) from public, anon;
grant execute on function public.social_search(text) to authenticated;

alter function public.social_request_friend(uuid) set schema debate_safety;
revoke execute on function debate_safety.social_request_friend(uuid) from authenticated;
create function public.social_request_friend(p_user_id uuid) returns void
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if not debate_safety.eligible(auth.uid()) then raise exception 'Confirm you are 16 or older first.'; end if;
  if not debate_safety.eligible(p_user_id) then raise exception 'Request unavailable'; end if;
  perform debate_safety.social_request_friend(p_user_id);
end $$;
revoke all on function public.social_request_friend(uuid) from public, anon;
grant execute on function public.social_request_friend(uuid) to authenticated;

alter function public.social_respond_friend(uuid,boolean) set schema debate_safety;
revoke execute on function debate_safety.social_respond_friend(uuid,boolean) from authenticated;
create function public.social_respond_friend(p_request_id uuid,p_accept boolean) returns void
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if not debate_safety.eligible(auth.uid()) then raise exception 'Confirm you are 16 or older first.'; end if;
  perform debate_safety.social_respond_friend(p_request_id,p_accept);
end $$;
revoke all on function public.social_respond_friend(uuid,boolean) from public, anon;
grant execute on function public.social_respond_friend(uuid,boolean) to authenticated;

alter function public.social_connections() set schema debate_safety;
revoke execute on function debate_safety.social_connections() from authenticated;
create function public.social_connections() returns table(user_id uuid,handle text,relationship text,request_id uuid)
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if not debate_safety.eligible(auth.uid()) then raise exception 'Confirm you are 16 or older first.'; end if;
  return query select * from debate_safety.social_connections();
end $$;
revoke all on function public.social_connections() from public, anon;
grant execute on function public.social_connections() to authenticated;

alter function public.social_incoming_invites() set schema debate_safety;
revoke execute on function debate_safety.social_incoming_invites() from authenticated;
create function public.social_incoming_invites() returns table(invite_id uuid,handle text,topic text,created_at timestamptz)
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if not debate_safety.eligible(auth.uid()) then raise exception 'Confirm you are 16 or older first.'; end if;
  return query select * from debate_safety.social_incoming_invites();
end $$;
revoke all on function public.social_incoming_invites() from public, anon;
grant execute on function public.social_incoming_invites() to authenticated;

alter function public.social_open_invite(uuid) set schema debate_safety;
revoke execute on function debate_safety.social_open_invite(uuid) from authenticated;
create function public.social_open_invite(p_invite_id uuid) returns text
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if not debate_safety.eligible(auth.uid()) then raise exception 'Confirm you are 16 or older first.'; end if;
  return debate_safety.social_open_invite(p_invite_id);
end $$;
revoke all on function public.social_open_invite(uuid) from public, anon;
grant execute on function public.social_open_invite(uuid) to authenticated;

revoke all on all functions in schema debate_safety from public, anon, authenticated;
create or replace function public.social_dismiss_invite(p_invite_id uuid) returns void
language plpgsql security definer set search_path = pg_catalog as $$
declare sender uuid;
begin
  select sender_id into sender from public.social_invites where id=p_invite_id and recipient_id=auth.uid();
  if not found then return; end if;
  perform public.social_lock_pair(sender,auth.uid());
  delete from public.social_invites where id=p_invite_id and recipient_id=auth.uid();
end $$;

create function public.block_debate_opponent(p_code text) returns void
language plpgsql security definer set search_path = pg_catalog as $$
declare opponent uuid;
begin
  select case when auth.uid()=d.for_player_id then d.against_player_id else d.for_player_id end
    into opponent from public.debates d where d.id=p_code and auth.uid() in (d.for_player_id,d.against_player_id);
  if opponent is null then raise exception 'Opponent unavailable'; end if;
  perform public.social_block(opponent);
end $$;
revoke all on function public.block_debate_opponent(text) from public, anon;
grant execute on function public.block_debate_opponent(text) to authenticated;

-- A block and a forfeit can arrive simultaneously. Whichever finalizes
-- the active row first determines what both clients see.
create function public.finish_debate_forfeit(p_code text, p_winner text, p_reason text) returns text
language plpgsql security definer set search_path = pg_catalog as $$
declare d public.debates%rowtype;
begin
  select * into strict d from public.debates where id=p_code for update;
  if d.status <> 'active' then return d.ended_reason; end if;
  if p_reason not in ('forfeit_left','forfeit_disconnect') then raise exception 'Invalid forfeit'; end if;
  perform public.apply_debate_result(d.id,d.for_player_id,d.against_player_id,p_winner,p_reason,d.ranked);
  return p_reason;
end $$;
revoke all on function public.finish_debate_forfeit(text,text,text) from public, anon, authenticated;
grant execute on function public.finish_debate_forfeit(text,text,text) to service_role;

-- Account management and safety reports stay available to existing users.
create policy age_required_debate_read on public.debates as restrictive for select to authenticated
  using ((select auth.jwt()->'app_metadata'->'debate_age_16') = 'true'::jsonb);
create policy age_required_message_read on public.messages as restrictive for select to authenticated
  using ((select auth.jwt()->'app_metadata'->'debate_age_16') = 'true'::jsonb);
commit;
