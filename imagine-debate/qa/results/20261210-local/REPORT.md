# Imagine Debate Docker QA · 10 December 2026

This run documents 87 test-plan cases. **25 passed, 4 failed, 35 had partial evidence, 7 were blocked, 13 were not run, 2 were deferred and 1 was inapplicable.** The separate 16+ signup-response check failed. A targeted Chromium retest subsequently completed all eight Open Exchange turns in two 375 px browser sessions.

[Case ledger (CSV)](ledger.csv) · [Case ledger (JSON)](ledger.json) · [Source manifest](source-manifest.json) · [Retest commands](../../README.md)

This report preserves the original run and its findings. For later focused checks on the merged branch, see [release readiness](../../../docs/release-readiness.md).

## Release and environment

- Git HEAD `326bf82` plus working-tree changes. The linked source manifest records file hashes and the supplied test plan hash. Test harness changes were mounted locally and original observations are preserved. There was no commit, push or deployment.
- Docker Engine 29.0.1, Linux containers, 20 available CPUs and approximately 15.2 GiB available RAM. Single Node 22 Socket.IO worker. The preliminary two-worker check used the shipped dependency list.
- PostgreSQL 17.12 with five repository migrations applied to `qa/baseline.sql`, a reconstructed schema. GoTrue 2.188.1 and PostgREST 14.10 ran as separate containers. Next.js 16.2.6 production build used local font responses. Playwright 1.56.1 Chromium used two independent contexts on a private Docker network.
- Edge handler source ran in a Node adapter. Gemini and Resend were simulated. Tests generated no live Gemini calls or mail deliveries. Hosted Edge JWT configuration, real provider quota, actual staging restore and human participation remain unverified.

| Image | Recorded SHA-256 ID or digest |
| --- | --- |
| Application build | `d0bf1fc0bcbddd399b6fdf60155ef7644899a5b4e50a5febbcad6ecc6dbb0805` |
| Node base | `bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070` |
| PostgreSQL | `69bacad2d537e24ac7f3e54cf875c3f0c2e8a985a40db3f63d27ab777748cd67` |
| GoTrue | `87db8c737af49a64236c461882ed3925f8b1e5c2c47176c64694dedc65153573` |
| PostgREST | `bca3f86f69d8ef7aa1e5ee65e66ce9a20c6c147be637517a7be8399e102901d1` |
| Playwright base | `f1e7e01021efd65dd1a2c56064be399f3e4de00fd021ac561325f2bfbb2b837a` |

## Existing simulated load evidence

| Players observed | Completed debates | Sender confirmation p95 |
| ---: | ---: | ---: |
| 2 | 1/1 | 56.7 ms |
| 10 | 5/5 | 253.4 ms |
| 25 | 12/12 | 43.7 ms |
| 50 | 25/25 | 40.4 ms |
| 100 | 50/50 | 44.5 ms |

The accelerated run used seed 314159 and mixed Classic, Open Exchange, passes and reconnects. The highest cohort lasted 5.6 seconds with 540 accepted turns and no unexpected errors reported by the driver. These timings measure sender socket confirmation with stub judging. The browser render path, sustained capacity and live-provider performance were outside this measurement. Further capacity tests stopped after the privacy finding and the existing evidence was retained without another load run. [Raw stage results](load-cohorts.log)

## Findings and how to retest

| ID | Observation | Evidence and focused retest |
| --- | --- | --- |
| QA-01 | Under-16 registration was rejected. Adult signup returned the supplied date in user and identity metadata. Subsequent account read, a fresh login and the database inspection showed no stored date. | Run `qa/age-observation.mjs`. Compare all three responses and require the date to be absent in each. Then check the age boundary and verify eligibility still works. [Initial failure](catalogue-1.log) · [Follow-up](age-observation.log) |
| QA-02 / K03-C | After discovery was disabled, the blocked-player list still disclosed that account's handle. | Run the hidden-handle case in `qa/extra.mjs` using synthetic accounts. Require an opaque fallback label and preserve the block record and unblock control. [Observation](additional-cases.log) |
| QA-03 / F01-U | The ID adapter let a noncanonical text ID collapse onto an existing numeric transcript identity. | Run the isolated helper check in `qa/judge-unit.mjs`. Require a unique canonical identity or explicit rejection. [Unit output](production-units.log) |
| QA-04 / R01-U | A timed-out 101-word draft was truncated and accepted while manual submission rejected over-limit text. | Repeat the 99, 100 and 101 word checks in `qa/judge-unit.mjs` after agreeing the timeout rule. [Unit output](production-units.log) |
| QA-05 / I04-C | A verdict saved during a temporary rating-write failure was still returned on retry, but the rating never applied. | Run `qa/faults.mjs`. Confirm recovery applies Elo once and reuses the original verdict with zero extra model calls. [Fault trace](faults.log) |
| QA-06 / T02-C | With Redis expected, the second backend exited because the Redis adapter package was missing. | Record the startup check independently of cross-worker room tests. Revisit when a multi-worker release is in scope. [Startup trace](worker2-preflight.log) |

## Other results and remaining scope

- The 4 existing unit tests passed. TypeScript and the frontend production build passed. Lint reported one missing React effect dependency warning in the lobby.
- The older socket regression first timed out because its test Auth and admission mocks used the prior contract. The updated fixture passed and preserves the earlier output. The November social fixture passed against its documented migration in a separate synthetic database. [Before](legacy-socket.log) · [Retest](socket-retest.log) · [Social fixture](social-original.log)
- The restart test preserved the committed message. The live room was no longer resumable and no winner was recorded. The restore rehearsal compared counts, grants and rating sums on the synthetic data. [Engine tests](engine.log) · [Restore](restore-1.log)
- Browser startup and hydration attempts initially failed in the harness. The production-build browser retest reached signup, consent, the support form and both outcomes through eight Open Exchange turns. [Browser retest](browser-final.log)
- The handover proposes verdict-only archived history and several restart, retry and retention decisions. The dashboard currently reads recent rows without a valid-verdict filter. Those product changes and their regression cases were outside this test run.
- The test ledger preserves cases with missing fixtures, unapproved policy or incomplete coverage. It gives the exact command and evidence where a case was exercised. This evidence was later published in a development snapshot. The privacy and rating recovery issues still need fixes and targeted retests before a release. See the [current project handover](../../../docs/HANDOVER.md).
