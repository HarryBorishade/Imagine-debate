-- Reconstructed minimum legacy schema. This fixture is not a production backup.
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade, username text,
 created_at timestamptz default now()
);
alter table public.profiles enable row level security;
create policy "Enable insert for authenticated users only"
 on public.profiles for insert to authenticated with check (true);

create table public.debates (
 id text primary key, topic text not null, description text, created_by uuid references auth.users(id) on delete set null,
 status text default 'waiting', time_per_turn int default 120, created_at timestamptz default now(),
 appraisal_status text default 'pending', appraisal_result jsonb, appraisal_error text, appraisal_model text,
 appraisal_attempts integer default 0, appraisal_started_at timestamptz, appraisal_completed_at timestamptz
);
create table public.messages (
 id bigint generated always as identity primary key, debate_id bigint not null, sender_id uuid, sender_username text,
 side text, argument_part text, stage_index integer, turn_index integer, content text, created_at timestamptz default now()
);
-- The recorded release migrations harden pre-existing cleanup routines.
-- No scheduler or actual cleanup is present in the disposable QA fixture.
create function public.cleanup_stale_debates() returns void language plpgsql as $$ begin return; end $$;
create function public.delete_debates_older_than_30_days() returns void language plpgsql as $$ begin return; end $$;

-- Legacy objects used by the hosted November policy migration.
create function public.rls_auto_enable() returns event_trigger language plpgsql as $$ begin return; end $$;
create table public.debate_judgements (
 id uuid primary key default gen_random_uuid(), debate_id text not null unique references public.debates(id) on delete cascade,
 winner text not null, scores jsonb not null, summary text not null, feedback_for text not null, feedback_against text not null
);
alter table public.debate_judgements enable row level security;
create policy "Authenticated users can read debate judgements" on public.debate_judgements
 for select to authenticated using (true);

-- This legacy row has no participants or transcript and cannot be judged.
insert into public.debates(id,topic,status,appraisal_status)
 values('1000','Legacy fixture','completed','not_ready');
