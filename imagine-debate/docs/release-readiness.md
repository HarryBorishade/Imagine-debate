# Supabase release status

On 30 December 2026 the linked Supabase project received the social, age and participant privacy migrations. The linked CLI confirmed all 13 local migration versions on 31 December. The [migration manifest](../supabase/release-migration-records.json) records local SQL hashes. The November policy optimisation was recovered from the hosted history.

The December integration retained the November migration checksums and kept the participant-safety migration after the reconciled social migration. The full sequence applied to a fresh synthetic Docker database. Focused local checks passed for hidden handles in the blocked list, cached verdict rating recovery without an additional provider call, and denial of direct room inserts by authenticated users. The [launch checklist](operations/launch-checklist.md) tracks the remaining public-release work.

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

The three superseded mode, cleanup and room-insert drafts were removed from the migration directory. The earlier social draft was moved after the reported applied versions. Preserve the reported applied files: make subsequent changes in new migrations. The layout test checks their hashes after normalizing line endings and detects duplicate versions and superseded drafts.

The August versions `20260811215436` and `20260816120000` are recorded on the linked project. The two earlier November migrations were applied after `20261121210844` following a schema restore and a dry run that identified exactly those missing versions and the three December migrations.

Use the installed CLI's help and the [official migration deployment guide](https://supabase.com/docs/guides/deployment/database-migrations) to inspect `migration list` and `db push --dry-run` against the explicitly identified staging target. Do not run a normal push during an audit. The repository is not a complete initial database schema; isolated testing below uses a synthetic baseline rather than claiming a fresh project can be built from these migrations alone.

## Implemented application fixes

The judge now attempts the result RPC for a cached appraisal as well as a fresh appraisal. A saved verdict whose result update failed can therefore recover without another AI call. The RPC uses participant IDs and ranked status from the recorded debate, and the recorded database function owns idempotency. The outcome page retains the saved verdict, explains when result saving is unfinished, and provides a retry action with visible failure feedback. The `rating_applied` flag means result finalization even for an unranked debate; the UI does not promise a rating change for Open Exchange.

The friends migration keeps a blocked user in the block list but shows `Blocked player` when that account has opted out of discovery. The reporting handler verifies the caller and participant relationship before saving. Only the service role can write reports. The deployed handler uses server-side notification settings and keeps the report if delivery fails.

The linked database enforces a declared minimum age of 16. Signup requires a single-use token that expires after five minutes. Existing players use `confirm_debate_age` and refresh their session. Private debate reads require a current eligibility flag and a matching session claim. This is a self-declared date check. Independent age assurance remains a separate launch decision.

The live checks used three synthetic accounts in a rolled-back transaction. Both participants could read the room, message and judgement. The third user could read only their own profile. The checks rejected a stale age claim and token reuse. The public API rejected anonymous room lookup, private reads and underage signup preparation. All 11 existing accounts and 43 historical messages remained in place. Room allocation skips codes with surviving messages.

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
node --test backend/tests/edge-functions.integration.test.mjs
```

The Edge tests need Deno and free local port 8000. They use synthetic local Auth/database responses, verify invalid and unrelated callers, repair a failed cached result, retain reports without notification, and verify deletion uses the caller's UUID. The database suite separately tests the actual supplied result SQL under PostgreSQL roles. It does not use production data or live AI/email services.

Frontend checks:

```powershell
npm run lint --prefix frontend
npm run build --prefix frontend
node --test frontend/lib/mergeMessageHistory.test.mjs
node frontend/tests/outcome-recovery.browser.mjs
```

The optional browser runner requires Node 24+, locally installed frontend dependencies and Chrome (or `CHROME_PATH`). It starts an isolated headless profile and local mock Supabase service, displays an existing verdict, exercises a failed retry, then verifies a successful retry clears the pending status. It does not exercise the deployed gateway or live Auth. Full two-browser create/join/fresh judging remains a staging check.

## What remains outside local verification

The linked project has `judge-debate` v8 and `submit-report` v3. The judge verifies participant identity and age eligibility. The [private worker](../README.md#local-judging) runs gpt-oss-20b through Ollama. The worker and both debate formats passed with simulated model replies. A live model host is still needed for new verdicts. Cached verdicts can recover ratings while the worker is offline. `delete-account` is present in the repository and still awaits deployment. The Vercel signup URL requires sign-in and the Render health check timed out. Verify both hosts and real email delivery before a public rollout.

Obtain an isolated schema baseline and synthetic accounts, then verify all application flows, real handler/gateway authentication, fresh judging, immediate and expired-disconnection forfeits, invitations, blocks and erasure. Rehearse a database restore with jobs and external integrations disabled and audit effective grants using `supabase/verification/release-security.sql`. The prior handover reports a restored result-RPC privilege mismatch: do not treat archive existence or successful table restore as proof that browser execution permissions are safe. Back up Storage objects, scheduler definitions, Edge Function source/settings and other service configuration separately as appropriate; source-code backups are not database recovery points.

Both cleanup schedules are active under `postgres`. The linked job history showed no failures in the preceding 24 hours. The hourly job runs at minute 0 and the daily job runs at 03:15 UTC. Check actual retention separately, including historical messages whose parent rooms are missing.

After staging evidence is reviewed, reconcile history, inspect the target's dry-run plan, apply only the approved pending SQL, deploy Edge Functions, then backend and frontend, and run smoke checks. Record commit/function versions and account for active in-memory rooms before restarting the backend. Existing privacy, support-mailbox and child-safety release gaps remain in the [launch checklist](operations/launch-checklist.md) and [friends and profiles guide](product/friends-and-profiles.md).


Password recovery follow-up: see [password recovery](password-recovery.md). The new reset route is verified with the real local inbox and must be added to hosted Auth redirect configuration and checked with hosted email delivery before rollout.
