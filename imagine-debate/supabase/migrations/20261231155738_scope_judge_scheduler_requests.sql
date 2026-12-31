begin;

-- pg_net is managed by Supabase and can retain default grants. Send only a
-- short-lived signature for one debate. The root secret stays in Vault.
create or replace view public.judge_scheduler_key with (security_barrier = true) as
  select encode(sha256(convert_to(encode(extensions.hmac(
    d.id || ':' || (floor(extract(epoch from now()) / 60)::bigint - offset_minutes),
    s.decrypted_secret, 'sha256'), 'hex'), 'UTF8')), 'hex') as digest,
    d.id as debate_id
  from vault.decrypted_secrets s
  cross join public.debates d
  cross join generate_series(0, 1) as offset_minutes
  where s.name = 'judge_scheduler_token'
    and d.status = 'completed' and d.ended_reason is null
    and d.appraisal_status in ('pending', 'processing');

revoke all on public.judge_scheduler_key from public, anon, authenticated;
grant select on public.judge_scheduler_key to service_role;

select cron.schedule('resume-debate-judging', '* * * * *', $job$
  select net.http_post(
    url := 'https://nxieymemspsauodknwld.supabase.co/functions/v1/judge-debate',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-judge-scheduler', encode(extensions.hmac(
        d.id || ':' || floor(extract(epoch from now()) / 60)::bigint,
        (select decrypted_secret from vault.decrypted_secrets where name = 'judge_scheduler_token'),
        'sha256'), 'hex')),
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

commit;
