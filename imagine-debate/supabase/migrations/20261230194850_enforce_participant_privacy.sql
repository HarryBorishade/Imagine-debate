begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- Grant clients only the operations used by the app. TRUNCATE, for example,
-- bypasses RLS. New public objects must receive explicit browser grants.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated;

revoke all on public.profiles, public.debates, public.messages,
  public.debate_judgements, public.reports, public.enquiries
  from public, anon, authenticated;
revoke all on sequence public.messages_id_seq, public.reports_id_seq,
  public.enquiries_id_seq from public, anon, authenticated;
grant select on public.profiles, public.debates, public.messages,
  public.debate_judgements to authenticated;
grant insert (name, email, message, user_id) on public.enquiries to anon, authenticated;

-- Only the reporting function writes reports. The browser cannot supply its
-- own reporter, target or timestamp or bypass the notification path.
drop policy if exists reports_insert_participant on public.reports;
drop policy if exists debates_insert_own on public.debates;
drop policy if exists "Authenticated users can read debate judgements" on public.debate_judgements;
create policy judgements_select_participant on public.debate_judgements
  for select to authenticated using (
    exists (select 1 from public.debates d where d.id = debate_judgements.debate_id
      and (select auth.uid()) in (d.for_player_id, d.against_player_id))
  );
alter policy profiles_select_owner on public.profiles using (id = (select auth.uid()));
alter policy messages_select_participant on public.messages using (
  exists (select 1 from public.debates d where d.id = messages.debate_id::text
    and (select auth.uid()) in (d.for_player_id, d.against_player_id))
);

-- The age flag is set only in server-owned app metadata. Require both a
-- refreshed JWT and a currently eligible account for private player data.
create or replace function debate_safety.eligible(player uuid) returns boolean
language sql stable security definer set search_path = pg_catalog as $$
  select exists (select 1 from auth.users u where u.id = player
    and u.deleted_at is null and not u.is_anonymous
    and (u.banned_until is null or u.banned_until <= now())
    and u.raw_app_meta_data->'debate_age_16' = 'true'::jsonb);
$$;
create function debate_safety.current_player_eligible() returns boolean
language sql stable security definer set search_path = pg_catalog as $$
  select (auth.jwt()->'app_metadata'->'debate_age_16') = 'true'::jsonb
    and debate_safety.eligible(auth.uid());
$$;
revoke all on function debate_safety.current_player_eligible() from public, anon;
grant execute on function debate_safety.current_player_eligible() to authenticated;
alter policy age_required_debate_read on public.debates
  using ((select debate_safety.current_player_eligible()));
alter policy age_required_message_read on public.messages
  using ((select debate_safety.current_player_eligible()));

create or replace function public.confirm_debate_age(p_birth_date text) returns void
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if auth.uid() is null or not debate_safety.old_enough(p_birth_date) then
    raise exception 'Imagine Debate is for players aged 16 or older.';
  end if;
  update auth.users set raw_app_meta_data =
    coalesce(raw_app_meta_data,'{}') || '{"debate_age_16":true}'::jsonb
    where id = auth.uid() and not is_anonymous and deleted_at is null
      and (banned_until is null or banned_until <= now());
  if not found then raise exception 'Account unavailable.'; end if;
end $$;
alter table debate_safety.signup_tokens enable row level security;
create index signup_tokens_expiry_idx on debate_safety.signup_tokens (expires_at);
alter function public.handle_new_user() set search_path = pg_catalog;
alter function public.sync_profile_username() set search_path = pg_catalog;
alter function public.delete_debates_older_than_30_days() set search_path = pg_catalog;
revoke execute on function public.cleanup_stale_debates(),
  public.delete_debates_older_than_30_days() from service_role;

-- A legacy transcript can outlive its room. Keep it inaccessible when the
-- four-digit allocator hits its code. The allocator retries skipped inserts.
create index messages_debate_id_idx on public.messages (debate_id);
create function debate_safety.prevent_transcript_reuse() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if new.id ~ '^[1-9][0-9]{3}$' and exists (
    select 1 from public.messages m where m.debate_id = new.id::bigint
  ) then
    return null;
  end if;
  return new;
end $$;
revoke all on function debate_safety.prevent_transcript_reuse() from public, anon, authenticated;
create trigger prevent_transcript_reuse before insert on public.debates
  for each row execute function debate_safety.prevent_transcript_reuse();

-- Leave the supported maintenance and service paths operational.
do $$
begin
  if has_function_privilege('anon','public.check_debate_code(text)','execute')
     or has_function_privilege('authenticated','public.apply_debate_result(text,uuid,uuid,text,text,boolean)','execute')
     or has_any_column_privilege('authenticated','public.debates','insert,update')
     or has_any_column_privilege('authenticated','public.reports','insert,update,select')
     or not has_function_privilege('service_role','public.apply_debate_result(text,uuid,uuid,text,text,boolean)','execute')
     or not has_table_privilege('service_role','public.reports','insert')
     or not has_table_privilege('service_role','public.messages','insert')
     or not has_function_privilege('postgres','public.delete_debates_older_than_30_days()','execute')
     or not has_function_privilege('postgres','public.cleanup_stale_debates()','execute') then
    raise exception 'Unexpected privileges after participant hardening';
  end if;
end $$;
notify pgrst, 'reload schema';
commit;
