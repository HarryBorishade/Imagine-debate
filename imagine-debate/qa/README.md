# Imagine Debate Docker QA

The [10 December report](results/20261210-local/REPORT.md) links the original test logs. The current harness uses fabricated accounts on an internal Compose network. It runs GoTrue and PostgREST against a reconstructed schema on Supabase PostgreSQL. The Node gateway runs the checked-in Edge handlers with simulated Cloudflare Workers AI and Resend responses.

The [31 December release record](../docs/release-readiness.md#judging-changes-and-verification) covers a separate live Cloudflare sample. Keep the Docker network internal and `cron.launch_active_jobs=off` because the migrations include a hosted URL. Local Auth confirms email automatically. The browser tests use the production build with local configuration.

## Launch rehearsal on 1 January 2027

The frontend production build, lint, backend build and all 15 migrations passed. Both mobile sessions signed up, joined rooms and completed both debate formats. They saw the same 80–70 fixture verdict after refresh. The ranked 14-turn match moved ratings from 400 each to 416 and 384. The eight-turn Open Exchange left both ratings unchanged.

The checks covered age boundaries, token reuse, private transcripts, invitations, blocking, forfeits, deletion of a test account, reporting during mail failure, duplicate review requests and cached result recovery. Simulated rate limits delayed retry for one hour. Timeouts and provider errors delayed retry for five minutes. The backup rehearsal restored application data and permissions with the scheduler excluded.

The signed retry worked against the local gateway after correcting the test database's Vault permissions to match the hosted service role. An older fixture marked pending without two participants returned HTTP 409 and blocked later retries. The fixture now uses `not_ready`. The hosted queue was empty. A server restart preserved committed messages but prevented resumption of an active room. See the [launch checklist](../docs/operations/launch-checklist.md) for the remaining work.

## Retest on a fresh stack

Run from `imagine-debate`. Use a distinct Compose project name for a fresh database and to preserve the 10 December containers. All commands below target the new project.

```powershell
docker compose -p imagine-debate-retest -f qa/compose.yml build runner browser
docker compose -p imagine-debate-retest -f qa/compose.yml up -d db auth rest
docker compose -p imagine-debate-retest -f qa/compose.yml logs --tail=10 auth
docker compose -p imagine-debate-retest -f qa/compose.yml exec -T db sh /qa/init.sh
docker compose -p imagine-debate-retest -f qa/compose.yml up -d --no-build gateway backend web
docker compose -p imagine-debate-retest -f qa/compose.yml logs --tail=10 web
```

Wait for GoTrue to finish its migrations before running `init.sh`. Wait for Next.js to report Ready before starting the browser checks. Start by running just the script for the defect being retested.

| Coverage | Compose arguments after `-f qa/compose.yml` |
| --- | --- |
| Signup response and subsequent sign-in | `run --rm --no-deps runner node qa/age-observation.mjs` |
| Profile privacy, opt-out, invitations, both modes, blocking | `run --rm --no-deps runner node qa/run.mjs` |
| Socket turn ordering, reconnect, restart and timeout | `run --rm --no-deps runner node qa/engine.mjs` |
| Concurrency for specific operations and blocked-list privacy | `run --rm --no-deps runner node qa/extra.mjs` |
| Judge arithmetic, transcript ordering, ID and word limits | `run --rm --no-deps runner node qa/judge-unit.mjs` |
| Judge retries, ratings and report failures | `run --rm --no-deps runner node qa/faults.mjs` |
| Browser signup, consent, support form, both debate formats, verdicts and ratings | `run --rm --no-deps browser` |
| Original socket regression | `run --rm --no-deps -w /app/backend runner node --test tests/socket.integration.test.mjs` |
| Original November social fixture | `exec -T db sh /qa/legacy-social.sh` |
| Synthetic database dump/restore and privilege checks | `exec -T db sh /qa/restore.sh` |
| Ranked and unranked test vectors | `exec -T db psql -X -U postgres -f /qa/rating-vectors.sql` |

Run `extra.mjs` and `faults.mjs` sequentially. The gateway fault settings are shared by containers in the same Compose project. The optional load script is retained to reproduce historical evidence. Current retests are the targeted cases above.

For the existing default QA project, `python qa/capture.py qa/results/<new-run-id> <log-name> <compose arguments>` writes a fresh log and redacts JWTs. Use a new run ID for each revision and retain the original failures.
