# Supabase release status

The [1 January 2027 Docker rehearsal](../qa/README.md#launch-rehearsal-on-1-january-2027) verified two-player signup, both debate formats, verdicts and ratings with simulated Cloudflare responses. The [launch checklist](operations/launch-checklist.md) covers the remaining hosted checks.

On 30 December 2026 the linked Supabase project received the social, age and participant privacy migrations. On 31 December it received two more migrations for Cloudflare judging and scheduled retries. The linked project now records **15 migrations**. The [migration manifest](../supabase/release-migration-records.json) records local SQL hashes. The two new files match the hosted statements after normalising line endings and trailing newlines. The November policy optimisation was recovered from hosted history.

## Live status on 31 December 2026

| Component | Verified status | Remaining check |
| --- | --- | --- |
| Vercel frontend | Anonymous requests to the homepage and signup returned HTTP 302 to Vercel sign-in. | Confirm the intended production domain and deployment protection. Test signup in a clean browser. |
| Render game server | `/health` returned HTTP 200 with status `ok` after about 18 seconds on the first check. | Verify the deployed revision, allowed browser origin, socket connection and room admission with two players. |
| Supabase | 11 public tables had row level security enabled. There were 11 accounts, no confirmed 16+ flags, 43 historical messages and no debate rows. | Exercise the existing-account age confirmation and session refresh. Check retention of messages whose rooms have gone. |
| Edge Functions | `judge-debate` v15 and `submit-report` v5 were active. Gateway JWT checks were enabled for reporting. The judge authenticates inside its handler. | Verify hosted report delivery. Deploy and test `delete-account`, which is missing from the deployed function list. |
| Cloudflare Workers AI | Both secrets worked. A synthetic debate scored 51–50 initially and 51–48 for FOR after a second review. The scheduled recovery job succeeded with an empty queue. | Complete an online match through the deployed frontend and game server. Verify both players see the same outcome and only one result transaction runs. |

The [launch checklist](operations/launch-checklist.md) tracks the remaining public-release work.

The December integration retained the November migration checksums and kept the participant-safety migration after the reconciled social migration. The earlier 13-migration sequence applied to a fresh synthetic Docker database. Focused local checks passed for hidden handles in the blocked list, cached verdict rating recovery without an additional provider call, and denial of direct room inserts by authenticated users.

## Migration reconciliation

| Version | Meaning | Local treatment |
| --- | --- | --- |
| 20261121145724 | Cleanup EXECUTE permissions | Preserve supplied SQL |
| 20261121145818 | Debate mode default and constraints | Preserve supplied SQL |
| 20261121145848 | Browser room-creation columns and write restrictions | Preserve supplied SQL |
| 20261121145956 | Result validation, stable profile locks and legacy forfeits | Preserve supplied SQL |
| 20261121150056 | Owner-only profile reads | Preserve supplied SQL |
| 20261121151618 | Check cleanup scheduler execution roles | Applied |
| 20261121152000 | Private friends, blocks and invitations | Applied |
| 20261121210844 | Trigger privileges and policy optimisation | Recovered from hosted history |
| 20261210193929 | Participant safeguards and server-controlled room creation | Applied |
| 20261230193000 | Single-use signup age token | Applied |
| 20261230194850 | Participant-only judgements, restricted grants and transcript isolation | Applied |
| 20261231155636 | Cloudflare judging, retry timestamps and scheduled queue recovery | Applied |
| 20261231155738 | Short-lived scheduler signatures scoped to each debate | Applied |

The three superseded mode, cleanup and room-insert drafts were removed from the migration directory. The earlier social draft was moved after the reported applied versions. Preserve the reported applied files: make subsequent changes in new migrations. The layout test checks their hashes after normalizing line endings and detects duplicate versions and superseded drafts.

The August versions `20260811215436` and `20260816120000` are recorded on the linked project. The two earlier November migrations were applied after `20261121210844` following a schema restore and a dry run that identified exactly those missing versions and the three December migrations.

Use the installed CLI's help and the [official migration deployment guide](https://supabase.com/docs/guides/deployment/database-migrations) to inspect `migration list` and `db push --dry-run` against the explicitly identified staging target. Do not run a normal push during an audit. The repository is not a complete initial database schema; isolated testing below uses a synthetic baseline rather than claiming a fresh project can be built from these migrations alone.

## Implemented application fixes

The judge now attempts the result RPC for a cached appraisal as well as a fresh appraisal. A saved verdict whose result update failed can therefore recover without another AI call. The RPC uses participant IDs and ranked status from the recorded debate, and the recorded database function owns idempotency. The outcome page retains the saved verdict, explains when result saving is unfinished, and provides a retry action with visible failure feedback. The `rating_applied` flag means result finalization even for an unranked debate; the UI does not promise a rating change for Open Exchange.

The friends migration keeps a blocked user in the block list but shows `Blocked player` when that account has opted out of discovery. The reporting handler verifies the caller and participant relationship before saving. Only the service role can write reports. The deployed handler uses server-side notification settings and keeps the report if delivery fails.

The linked database enforces a declared minimum age of 16. Signup requires a single-use token that expires after five minutes. Existing players use `confirm_debate_age` and refresh their session. Private debate reads require a current eligibility flag and a matching session claim. The check uses a self-declared date. Independent age assurance remains a separate launch decision.

The participant privacy checks used three synthetic accounts in a rolled-back transaction. Both participants could read the room, message and judgement. The third user could read only their own profile. The checks rejected a stale age claim and token reuse. The public API rejected anonymous room lookup, private reads and underage signup preparation. All 11 existing accounts and 43 historical messages remained in place. Room allocation skips codes with surviving messages.

## Judging changes and verification

- [`363a807`](https://github.com/HarryBorishade/Imagine-debate/commit/363a807) protected signup birth dates, restricted transcript IDs to canonical positive integers and enforced the 100-word limit at timeout. [`440b1d1`](https://github.com/HarryBorishade/Imagine-debate/commit/440b1d1) reconciled the migrations and restricted participant data and browser writes.
- [`8104409`](https://github.com/HarryBorishade/Imagine-debate/commit/8104409) introduced the durable queue and optional local worker. Ollama ran OpenAI’s `gpt-oss:20b` on a Windows PC. A synthetic review took about 2 minutes 19 seconds, including a second pass. Repeating the worker run applied the result once in the test database.
- [`fed3b03`](https://github.com/HarryBorishade/Imagine-debate/commit/fed3b03) moved online scoring to Cloudflare Workers AI. The production function replaced the temporary test handler. The local worker and Ollama service were stopped. The PC can be off during online play.
- The live synthetic check used the actual Cloudflare model and scoring code with fictional arguments. The deployed handler accepted the game server credential for a nonexistent debate and returned 404. Missing and invalid credentials returned 401. A forged scheduler signature returned 403.
- Deno type checks and six local integration tests passed. A separate simulation verified a one-hour wait after HTTP 429, duplicate claim prevention, a second review, recalculated totals and a single result transaction. These checks used a simulated database. No player debate was available for a live end-to-end test.

## Repeatable local checks

From `imagine-debate/`:

```powershell
powershell -ExecutionPolicy Bypass -File backend/tests/run-hardening-postgres.ps1
node --test backend/tests/release-migration-layout.test.mjs
npm run build --prefix backend
node --test backend/dist/debateFormat.test.js backend/dist/moderation.test.js backend/tests/socket.integration.test.mjs
```

Cache and type-check the Edge Function imports, then run their handlers with external network access denied:

```powershell
deno check --no-lock supabase/functions/judge-debate/index.ts supabase/functions/submit-report/index.ts supabase/functions/delete-account/index.ts
node --test backend/tests/edge-functions.integration.test.mjs backend/tests/judge-worker.integration.test.mjs
```

The Edge tests need Deno and free local port 8000. The optional worker test needs port 11434 free. They use synthetic local Auth/database responses, verify invalid and unrelated callers, repair a failed cached result, retain reports without notification, and verify deletion uses the caller's UUID. The database suite separately tests the actual supplied result SQL under PostgreSQL roles. It does not use production data or live AI/email services.

Frontend checks:

```powershell
npm run lint --prefix frontend
npm run build --prefix frontend
node --test frontend/lib/mergeMessageHistory.test.mjs
node frontend/tests/outcome-recovery.browser.mjs
```

The optional browser runner requires Node 24+, locally installed frontend dependencies and Chrome (or `CHROME_PATH`). It starts an isolated headless profile and local mock Supabase service, displays an existing verdict, exercises a failed retry, then verifies a successful retry clears the pending status. It does not exercise the deployed gateway or live Auth. Full two-browser create/join/fresh judging remains a staging check.

## What remains outside local verification

Confirm the deployed Vercel and Render revisions before admitting players. The signup page must request the age token required by the linked database. Test real email confirmation, account recovery and report notifications. See the [deployment guide](operations/deployment.md) for the hosted judge and the [launch checklist](operations/launch-checklist.md) for release decisions.

Obtain an isolated schema baseline and synthetic accounts, then verify all application flows, real handler/gateway authentication, fresh judging, immediate and expired-disconnection forfeits, invitations, blocks and erasure. Rehearse a database restore with jobs and external integrations disabled and audit effective grants using `supabase/verification/release-security.sql`. The prior handover reports a restored result-RPC privilege mismatch: do not treat archive existence or successful table restore as proof that browser execution permissions are safe. Back up Storage objects, scheduler definitions, Edge Function source/settings and other service configuration separately as appropriate; source-code backups are not database recovery points.

Both cleanup schedules are active under `postgres`. The linked job history showed no failures in the preceding 24 hours. The hourly job runs at minute 0 and the daily job runs at 03:15 UTC. The separate judging job checks for due work every minute. Check actual retention separately, including historical messages whose parent rooms are missing.

After staging evidence is reviewed, reconcile history, inspect the target's dry-run plan, apply only the approved pending SQL, deploy Edge Functions, then backend and frontend, and run smoke checks. Record commit/function versions and account for active in-memory rooms before restarting the backend. Existing privacy, support-mailbox and child-safety release gaps remain in the [launch checklist](operations/launch-checklist.md) and [friends and profiles guide](product/friends-and-profiles.md).


The [password recovery guide](password-recovery.md) covers the reset route tested with a local inbox. Add it to hosted Auth redirect configuration and test hosted email delivery before rollout.
