# Imagine Debate Docker QA

The [10 December report](results/20261210-local/REPORT.md) links the complete case ledger, observed defects and original test logs. This harness uses fabricated accounts in a private Compose network. It runs GoTrue and PostgREST against reconstructed PostgreSQL fixtures. The Node gateway simulates Ollama and Resend and invokes the private judging path only for the synthetic service role.

The [31 December release record](../docs/release-readiness.md#judging-changes-and-verification) covers the separate live Cloudflare sample and simulated retry checks. The Docker harness exercises the local worker path. For a hosted release, also verify both browsers can join the game server and see the same verdict with the local worker stopped.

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
| Browser signup, consent, support form and mobile Open Exchange | `run --rm --no-deps browser` |
| Original socket regression | `run --rm --no-deps -w /app/backend runner node --test tests/socket.integration.test.mjs` |
| Original November social fixture | `exec -T db sh /qa/legacy-social.sh` |
| Synthetic database dump/restore and privilege checks | `exec -T db sh /qa/restore.sh` |
| Ranked and unranked test vectors | `exec -T db psql -X -U postgres -f /qa/rating-vectors.sql` |

Run `extra.mjs` and `faults.mjs` sequentially. The gateway fault settings are shared by containers in the same Compose project. The optional load script is retained to reproduce historical evidence. Current retests are the targeted cases above.

For the existing default QA project, `python qa/capture.py qa/results/<new-run-id> <log-name> <compose arguments>` writes a fresh log and redacts JWTs. Use a new run ID for each revision and retain the original failures.
