# Imagine Debate deployment and configuration

These are setup and review notes for the December 2026 release. Build the first review environment with the [Docker QA harness](../../qa/README.md), which uses synthetic data and simulated vendor responses. For normal development with a compatible Supabase project, follow the [quick start](../../README.md).

## Runtime configuration

| Set in | Settings | Purpose |
| --- | --- | --- |
| Web frontend | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase URL and client key for the target project's Auth and Data API. |
| Web frontend | `NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL` | Browser accessible socket URL and public site URL. The local browser uses port 4000 on localhost. Configure the socket URL explicitly for hosted or network use. |
| Web frontend | `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Optional support address and Google Analytics measurement ID. Confirm mailbox ownership and verify the consent path. |
| Socket.IO backend | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `FRONTEND_URL`, `HOST`, `PORT` | Use the same Supabase project. Set `FRONTEND_URL` to the permitted browser origin or comma-separated origins. Defaults are `localhost:3000` for the frontend origin, `0.0.0.0` for the bind host and 4000 for the backend port. |
| Supabase Edge runtime | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase connection and verified participant access. |
| Supabase Edge secrets | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Hosted scoring with Workers AI. Store in the target Supabase project. |
| Optional local worker | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env` | Use only with an isolated development project. Follow the [local judging setup](../../README.md#local-judging). |
| Supabase Edge runtime | `RESEND_API_KEY`, `REPORT_RECIPIENT`, `REPORT_FROM_EMAIL` | Optional report email delivery. Monitor stored reports independently of mail. |

Use the [frontend template](../../frontend/.env.example) and [backend template](../../backend/.env.example) as a reference. Store the service-role and provider keys in the target host's secret store. Use separate credentials for isolated staging. Keep `REDIS_URL` blank for the tested single-worker setup. GitHub contains a historical [backend heartbeat](../../../.github/workflows/keep-backend-warm.yml) with a fixed endpoint. Review its target and whether it should run before connecting a new host.

## Hosted judging

1. In [Workers AI](https://developers.cloudflare.com/workers-ai/get-started/rest-api/), choose **Use REST API** and create a token limited to the intended account with Workers AI Read and Edit permissions. Copy its account ID. Save both values in [Supabase Edge Function Secrets](https://supabase.com/docs/guides/functions/secrets) using the names above. Keep the token out of Git, browser variables and Vercel.
2. Apply the two judging migrations in order. The first adds `appraisal_retry_at`, a Vault secret, `pg_net` and the `resume-debate-judging` job. The second scopes each request to one debate and the current or previous minute. The HTTP queue carries a short-lived signature. Browser roles cannot read the verification view. The Edge Function reads it with the service role. Check both migrations before enabling the job in another environment.
3. The migration contains the linked project's function URL. For staging, configure the scheduled job to call the staging project before allowing any jobs to run. Check the destination in `cron.job`. Preserve the applied migration files and record environment-specific changes separately.
4. Deploy `judge-debate` with gateway JWT verification disabled as configured in the repo. Its handler checks the authenticated participant and age flag, the backend service credential or the scheduler signature. Verify rejection of an anonymous request, a third player and a forged signature. Test a synthetic debate before enabling public access.

The game server marks the room completed and calls the Edge Function. Supabase claims a pending debate once, returns HTTP 202 and runs the review in the background. The judge reads the saved motion and ordered arguments. It sends the sides and debate text to [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/) using `@cf/openai/gpt-oss-20b`. The prompt omits account names and IDs. Players can still type identifying details into their arguments.

The model scores five categories out of 20 per side. A difference of four points or less, confidence below 0.75 or a review flag triggers a second pass. The handler checks the response, recalculates totals and saves the verdict. The result RPC uses stored participant IDs and ranked status. A cached result can retry finalisation without another model call.

### Recovery and costs

- Each minute the scheduler picks at most one due debate. A processing claim older than five minutes is eligible for recovery. A network failure or provider 5xx response delays the next attempt by five minutes. HTTP 429 delays it by one hour. The outcome page lets players retry a failed review.
- Check `cron.job_run_details`, the Edge Function logs, the debate's appraisal status and retry timestamp, and Workers AI usage. A successful schedule run with an empty queue confirms the job ran. To verify scoring, check a completed synthetic debate and the saved `appraisal_model`.
- The [Workers AI free plan](https://developers.cloudflare.com/workers-ai/platform/pricing/) includes 10,000 neurons per day, resetting at 00:00 UTC. Usage depends on input and output tokens, including second reviews. At 3,000 input and 1,500 output tokens per debate across all passes, the allowance covers roughly 100 debates per day. Track actual usage before promising capacity.
- The [local Ollama worker](../../README.md#local-judging) is for isolated testing. The Windows installation and manual launcher remain available locally. The production switch stopped both the worker and Ollama. Avoid running the local launcher against the live queue.

## Staging sequence

1. **Pick a source revision.** Use the reconciled migration set on `master`. Compare it with the target database history and review the expected pending migrations. Review table definitions, grants, effective row policies and installed functions. The bundled SQL is incremental. Restore a reviewed baseline in a disposable database before applying changes.
2. **Configure Auth and build.** Use a staging Supabase project and set the site URL, authorised redirect URLs, email settings and callback expectations for that revision. Install from lockfiles and build the frontend and backend. Review the environment matrix above and confirm that browser code gets only public configuration.
3. **Apply the reconciled database changes first.** Create and test a restorable backup. Apply migrations after verifying their prerequisites and checking that both old records and new room formats still work. The December migrations expect the mode and social schema before the participant safety migration.
4. **Deploy the matching backend and Edge Functions, then the frontend.** Check the Socket.IO host's health and browser origin settings. Verify the deployed Auth contract for all three Edge Functions. The checked-in configuration disables gateway JWT verification for `judge-debate`, whose handler checks signed-in participants, the backend service credential or a scoped scheduler signature. The repository enables gateway verification for `delete-account`. This function still needs deployment and testing. Confirm gateway verification for `submit-report` and its session and participant checks in staging. Deploy the web build last.
5. **Run a two-account smoke test.** Cover signup/confirmation, both formats and rating outcomes, invitation access, blocking, report storage and delivery, and account deletion. Check frontend and backend logs, Supabase errors, backup restore and moderation ownership. Keep the current [release checklist](release-privacy-safety.md) alongside the evidence.

The linked database already has migration `20261230193000`. Check that the deployed signup page matches it. The new page calls `prepare_debate_signup` before signup. The updated database requires its single-use token, so the previous signup page will fail after migration. Test the previous application versions against the migrated staging database before relying on a rollback. Coordinate backend restarts around active debates because timers and drafts live in one process. Preserve records and moderation evidence while reviewing failures. Document the exact revisions and migration history used for each environment.
