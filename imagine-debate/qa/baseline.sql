-- Reconstructed minimum legacy schema. This fixture is not a production backup.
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
insert into public.debates(id,topic,status) values('1000','Legacy fixture','completed');
