begin;
create extension if not exists pg_net with schema extensions;

-- Only the scheduler needs the plaintext token. The Edge Function checks its
-- digest using a service-only view. Keep the token out of cron and git history.
select vault.create_secret(
  encode(extensions.gen_random_bytes(32), 'hex'), 'judge_scheduler_token'
);

create view public.judge_scheduler_key with (security_barrier = true) as
  select encode(sha256(convert_to(decrypted_secret, 'UTF8')), 'hex') as digest
  from vault.decrypted_secrets where name = 'judge_scheduler_token';
revoke all on public.judge_scheduler_key from public, anon, authenticated;
grant select on public.judge_scheduler_key to service_role;

alter table public.debates add column appraisal_retry_at timestamptz;

-- The regular game notification starts reviews immediately. This job recovers
-- missed notifications, interrupted workers and temporarily unavailable models.
select cron.schedule('resume-debate-judging', '* * * * *', $job$
  select net.http_post(
    url := 'https://nxieymemspsauodknwld.supabase.co/functions/v1/judge-debate',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-judge-scheduler', (select decrypted_secret from vault.decrypted_secrets
                            where name = 'judge_scheduler_token')),
    body := jsonb_build_object('debateId', d.id),
    timeout_milliseconds := 15000
  )
  from public.debates d
  where d.status = 'completed' and d.ended_reason is null
    and ((d.appraisal_status = 'pending' and coalesce(d.appraisal_retry_at, now()) <= now())
      or (d.appraisal_status = 'processing' and d.appraisal_started_at < now() - interval '5 minutes'))
  order by d.created_at
  limit 1;
$job$);

-- pg_net request headers can contain the scheduler token.
revoke usage on schema net from public, anon, authenticated;
revoke all on net.http_request_queue from public, anon, authenticated;
revoke all on net._http_response from public, anon, authenticated;
commit;
