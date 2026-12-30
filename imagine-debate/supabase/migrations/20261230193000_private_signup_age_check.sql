begin;

-- GoTrue can return the original signup metadata before database triggers
-- remove it. Check the date separately and give Auth only a single-use token.
create table debate_safety.signup_tokens (
  token text primary key default gen_random_uuid()::text,
  expires_at timestamptz not null default now() + interval '5 minutes'
);
revoke all on debate_safety.signup_tokens from public, anon, authenticated;

create function public.prepare_debate_signup(p_birth_date text) returns text
language plpgsql security definer set search_path = pg_catalog as $$
declare signup_token text;
begin
  if not debate_safety.old_enough(p_birth_date) then
    raise exception 'Imagine Debate is for players aged 16 or older.';
  end if;
  delete from debate_safety.signup_tokens where expires_at <= now();
  insert into debate_safety.signup_tokens default values returning token into signup_token;
  return signup_token;
end $$;
revoke all on function public.prepare_debate_signup(text) from public;
grant execute on function public.prepare_debate_signup(text) to anon, authenticated;

create or replace function debate_safety.guard_auth_user() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
declare display_name text := new.raw_user_meta_data->>'username';
begin
  if tg_op = 'INSERT' then
    if new.raw_user_meta_data ? 'debate_birth_date' then
      raise exception 'Check your age before signing up.';
    end if;
    delete from debate_safety.signup_tokens
      where token = new.raw_user_meta_data->>'debate_signup_token' and expires_at > now();
    if not found then
      raise exception 'Check your age before signing up.';
    end if;
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data,'{}') || '{"debate_age_16":true}'::jsonb;
  end if;
  new.raw_user_meta_data := new.raw_user_meta_data - 'debate_birth_date' - 'debate_signup_token';
  if tg_op = 'INSERT' or display_name is distinct from old.raw_user_meta_data->>'username' then
    if display_name is null or length(btrim(display_name)) not between 3 and 20
       or display_name ~ '[[:cntrl:]]' then raise exception 'Choose a username of 3 to 20 characters.'; end if;
    perform debate_safety.check_text(display_name,true);
  end if;
  return new;
end $$;

create or replace function debate_safety.strip_identity_birth_date() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  new.identity_data := new.identity_data - 'debate_birth_date' - 'debate_signup_token';
  return new;
end $$;
drop trigger strip_debate_birth_date on auth.identities;
create trigger strip_debate_birth_date before insert or update of identity_data on auth.identities
for each row when (new.identity_data ?| array['debate_birth_date','debate_signup_token'])
execute function debate_safety.strip_identity_birth_date();

commit;
