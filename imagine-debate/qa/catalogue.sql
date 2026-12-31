\set ON_ERROR_STOP on
-- Run only inside the QA database. Roll back even the code-exhaustion fixture.
begin;
select id as actor from auth.users where raw_app_meta_data->>'debate_age_16'='true' limit 1 \gset
select set_config('request.jwt.claim.sub', :'actor', true);
-- Model an existing account with a stale eligibility claim. All changes here
-- are rolled back, including the subsequent age confirmation.
update auth.users set raw_app_meta_data=raw_app_meta_data - 'debate_age_16'
 where id=auth.uid();
select set_config('request.jwt.claims','{"app_metadata":{"debate_age_16":true}}',true);
set local role authenticated;
do $$
begin
 if exists(select from public.debates) or exists(select from public.messages)
    or exists(select from public.debate_judgements) then
   raise exception 'Stale eligibility claim allowed a private read';
 end if;
 if not exists(select from public.profiles where id=auth.uid()) then
   raise exception 'Existing account lost access to its own profile';
 end if;
 begin
   perform public.confirm_debate_age('2020-01-01');
   raise exception 'Underage account was accepted';
 exception when raise_exception then
   if sqlerrm <> 'Imagine Debate is for players aged 16 or older.' then raise; end if;
 end;
 perform public.confirm_debate_age('1990-01-01');
end $$;
reset role;
do $$ begin
 if not debate_safety.eligible(auth.uid()) then raise exception 'Age confirmation failed'; end if;
 if exists(select from auth.users where id=auth.uid() and raw_user_meta_data ? 'debate_birth_date') then
   raise exception 'Birth date retained';
 end if;
end $$;
do $$ declare mode text; begin
 select format_version into mode from public.debates where id='1000';
 if mode <> 'classic_v1' then raise exception 'Legacy migration default'; end if;
end $$;
select 'J04-C / T03-C privilege inventory' as label,
 has_function_privilege('authenticated','public.apply_debate_result(text,uuid,uuid,text,text,boolean)','execute') browser_result,
 has_function_privilege('service_role','public.apply_debate_result(text,uuid,uuid,text,text,boolean)','execute') service_result,
 has_table_privilege('authenticated','public.messages','insert') browser_message_insert,
 has_table_privilege('authenticated','public.debates','update') browser_debate_update,
 has_table_privilege('authenticated','public.profiles','update') browser_profile_update;
select 'M02-C' as label, exists(select from pg_extension where extname='pg_cron') cron_installed,
 array(select proname from pg_proc where pronamespace='public'::regnamespace and proname like '%cleanup%') cleanup_functions;
select 'age-storage' as label,count(*) filter(where raw_user_meta_data ? 'debate_birth_date') retained_user_dates,
 (select count(*) from auth.identities where identity_data ? 'debate_birth_date') retained_identity_dates from auth.users;
-- Seed PostgreSQL's random generator so production code hits a known collision.
do $$ declare first_code text; second_code text; actual text; attempt int; before_count int; dummy int;
begin
 perform setseed(0.417);
 first_code := (1000+floor(random()*9000)::int)::text;
 second_code := (1000+floor(random()*9000)::int)::text;
 if exists(select from public.debates where id=first_code) then raise exception 'First candidate already occupied';end if;
 -- A historical message without its room must also reserve its code.
 alter table public.messages disable trigger active_debate_messages;
 insert into public.messages(debate_id,content) values(first_code::bigint,'Synthetic orphan');
 alter table public.messages enable trigger active_debate_messages;
 -- Scope changes to this rolled-back transaction. A free candidate must stay free.
 if exists(select from public.debates where id=second_code) then raise exception 'Second candidate already occupied; choose another seed';end if;
 perform setseed(0.417);
 actual:=public.create_debate_room('Collision test',null,false,'classic_v1',30,null);
 if actual<>second_code then raise exception 'Expected second candidate %, got %',second_code,actual;end if;
 if exists(select from public.debates where id=first_code) then raise exception 'Orphaned transcript was reused';end if;
 raise notice 'B03-C / F02-C / O01-U occupied %, next %, allocated %',first_code,second_code,actual;
 insert into public.debates(id,topic) select n::text,'All codes occupied' from generate_series(1000,9999)n on conflict do nothing;
 select count(*) into before_count from public.debates;
 begin
   perform public.create_debate_room('Exhaustion',null,false,'classic_v1',30,null);
   raise exception 'Missing exhaustion failure';
 exception when others then
   if sqlerrm <> 'Could not allocate a room code. Please try again.' then raise;end if;
 end;
 if (select count(*) from public.debates)<>before_count then raise exception 'Unexpected extra room';end if;
 raise notice 'O01-U exhausted keyspace, row delta 0';
end $$;
rollback;
