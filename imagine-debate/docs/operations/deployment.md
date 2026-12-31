# Imagine Debate deployment and configuration

These are setup and review notes for the December snapshot. Build the first review environment with the [Docker QA harness](../../qa/README.md), which uses synthetic data and simulated vendor responses. For normal development with a compatible Supabase project, follow the [quick start](../../README.md).

## Runtime configuration

| Set in | Settings | Purpose |
| --- | --- | --- |
| Web frontend | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase URL and client key for the target project's Auth and Data API. |
| Web frontend | `NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL` | Browser accessible socket URL and public site URL. The local browser uses port 4000 on localhost. Configure the socket URL explicitly for hosted or network use. |
| Web frontend | `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Optional support address and Google Analytics measurement ID. Confirm mailbox ownership and verify the consent path. |
| Socket.IO backend | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `FRONTEND_URL`, `HOST`, `PORT` | Use the same Supabase project. Set `FRONTEND_URL` to the permitted browser origin or comma-separated origins. Defaults are `localhost:3000` for the frontend origin, `0.0.0.0` for the bind host and 4000 for the backend port. |
| Supabase Edge runtime | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase connection and verified participant access. |
| Private judge worker | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env` | Run on the computer hosting Ollama. Follow the [local judging setup](../../README.md#local-judging). |
| Supabase Edge runtime | `RESEND_API_KEY`, `REPORT_RECIPIENT`, `REPORT_FROM_EMAIL` | Optional report email delivery. Monitor stored reports independently of mail. |

Use the [frontend template](../../frontend/.env.example) and [backend template](../../backend/.env.example) as a reference. Store the service-role and provider keys in the target host's secret store. Use separate credentials for isolated staging. Keep `REDIS_URL` blank for the tested single-worker setup. GitHub contains a historical [backend heartbeat](../../../.github/workflows/keep-backend-warm.yml) with a fixed endpoint. Review its target and whether it should run before connecting a new host.

The worker contacts Ollama at `127.0.0.1:11434` and runs `gpt-oss:20b`. It needs outbound Supabase access only. Keep Ollama on loopback. The worker processes one debate at a time and can reclaim an interrupted review after five minutes. Players can retry failed reviews. The hosted function can recover a saved verdict’s rating update even when the worker is offline.

## Staging sequence

1. **Pick a source revision.** Use the reconciled migration set on `master`. Compare it with the target database history and review the expected pending migrations. Review table definitions, grants, effective row policies and installed functions. The bundled SQL is incremental. Restore a reviewed baseline in a disposable database before applying changes.
2. **Configure Auth and build.** Use a staging Supabase project and set the site URL, authorised redirect URLs, email settings and callback expectations for that revision. Install from lockfiles and build the frontend and backend. Review the environment matrix above and confirm that browser code gets only public configuration.
3. **Apply the reconciled database changes first.** Create and test a restorable backup. Apply migrations after verifying their prerequisites and checking that both old records and new room formats still work. The December migrations expect the mode and social schema before the participant safety migration.
4. **Deploy the matching backend and Edge Functions, then the frontend.** Check the Socket.IO host's health and browser origin settings. Verify the deployed Auth contract for all three Edge Functions. The checked-in configuration disables gateway JWT verification for `judge-debate`, whose handler checks signed-in callers or the backend service credential. It enables gateway verification for `delete-account`. Confirm the intended gateway setting for `submit-report` and its session and participant checks in staging. Deploy the web build last.
5. **Run a two-account smoke test.** Cover signup/confirmation, both formats and rating outcomes, invitation access, blocking, report storage and delivery, and account deletion. Check frontend and backend logs, Supabase errors, backup restore and moderation ownership. Keep the current [release checklist](release-privacy-safety.md) alongside the evidence.

Coordinate the signup page and migration `20261230193000` in the same release window. The new page calls `prepare_debate_signup` before signup. The updated database requires its single-use token, so the previous signup page will fail after migration. Test the previous application versions against the migrated staging database before relying on a rollback. Coordinate backend restarts around active debates because timers and drafts live in one process. Preserve records and moderation evidence while reviewing failures. Document the exact revisions and migration history used for each environment.
