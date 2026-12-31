# Imagine Debate buyer and maintainer handover

Imagine Debate is a two-player web app for timed, written debates. One person creates a motion, shares a room code or invites a friend, and both players choose opposing sides. Cloudflare Workers AI running OpenAI’s GPT-OSS 20B scores completed debates and returns a winner or draw with feedback. Ranked Structured debates can change player ratings.

**Status on 31 December 2026** — GitHub `master` contains the Cloudflare integration in `fed3b03`. Supabase has 15 migrations and the hosted judge is active. The Render health check passed. Vercel required sign-in on the homepage and signup route. The next milestone is a two-player rehearsal on the intended production domain. See the [release evidence](release-readiness.md) and [launch checklist](operations/launch-checklist.md).

[Homepage screenshot](assets/homepage.png) · [Documentation index](README.md) · [Developer quick start](../README.md)

## The product

| Feature | What the snapshot does |
| --- | --- |
| Structured | Seven stages from opening to closing, up to 14 turns. FOR speaks first in each stage. The host can choose ranked or unranked. |
| Open Exchange | Eight turns across openings, two exchanges and closings. Always unranked. Questions and replies use ordinary argument text. |
| Live rooms | Two signed-in players pick sides and ready up. Turns can last 30, 60, 120, 180 or 300 seconds. Each submitted argument has a 100-word limit. Same-process reconnect is supported. |
| Results | The hosted judge scores logic, evidence, rebuttal, clarity and conduct, each out of 20. The app validates category scores and computes totals. A normal verdict requires an argument from each side. Ranked results and forfeits can affect ratings. |
| Social | Exact-handle discovery is optional and off by default. Friends explicitly accept requests. A friend invitation reserves a room for the host and recipient. A standard room uses a shared four-digit code. |
| Safety | The app uses a self-declared 16+ signup and eligibility check. Players can report and block from the room or outcome. An active debate closed by a block awards no rating change. Reports are saved even if notification fails. The app checks common disallowed language. |
| Account and support | Email/password sign-in, settings, account deletion entry point, history, contact enquiries and public rules, privacy and cookie pages. Optional Google Analytics loads after consent when configured. |

There is no billing or subscription flow in this snapshot. Linked replies, persistent live-room recovery, school access and verified age assurance are product work that would need separate design and implementation.

## How it works

| Part | Code and responsibility |
| --- | --- |
| Web frontend | [`frontend/`](../frontend/) uses Next.js, React and Tailwind. It handles sign-in, discovery, room creation, lobby, debate, outcomes and account settings. |
| Live debate server | [`backend/src/socketServer.ts`](../backend/src/socketServer.ts) uses Node.js, Express and Socket.IO. It verifies the Supabase session, controls admission, timers, turns and reconnects, and persists accepted messages. Active turns, timers and drafts live in process memory. |
| Identity and database | [`supabase/`](../supabase/) contains incremental migrations and function configuration. Supabase Auth identifies users. Postgres stores profiles, debates, messages, social records, reports and enquiries. Row level security and database functions control access. |
| Judging | [`judge-debate`](../supabase/functions/judge-debate/) verifies access, claims a pending debate and calls Cloudflare Workers AI. Close or uncertain scores trigger a second review. Supabase stores the result and applies eligible rating changes. The [local worker](../backend/judge-worker.ts) remains available for isolated development. |
| Reporting and account deletion | [`submit-report`](../supabase/functions/submit-report/) saves participant reports and can notify staff through Resend. [`delete-account`](../supabase/functions/delete-account/) resolves the signed-in caller and requests Auth deletion. Verify actual data cascades and retention before a live transfer. |
| QA | [`qa/`](../qa/) builds an isolated Docker stack for synthetic accounts. It runs local Postgres, GoTrue, PostgREST, the app and a test adapter for the Edge handlers with simulated Ollama and Resend responses. |

The normal flow is signup or sign-in, then room creation or joining, then a Socket.IO debate. The backend records completion and requests judging. The Edge Function sends the topic and arguments to Cloudflare and stores the verdict in Supabase, where participants can read it. A scheduled job retries overdue work. Support and moderation workflows can also involve account identifiers and report content, so inspect those data flows before handing over a live project.

## Source and deployment status

- The linked Supabase project has the 16+ signup check, participant-only records, private invitations and reporting safeguards. Hosted scoring runs independently of the developer’s PC. See the [verified database and function versions](release-readiness.md).
- The December snapshot at `db91ed2` contains the original QA evidence. The merged default branch includes password recovery, the signup and participant safeguards, and the Cloudflare integration. The [release record](release-readiness.md#judging-changes-and-verification) traces the changes by commit.
- Review the merged migration list against the target database before applying any SQL. The repository migrations build on prior tables. The Docker database is a synthetic test schema.
- The application has four deployment steps to coordinate on a reviewed staging branch. These are the database, Supabase Edge Functions, Socket.IO server and web frontend. The [deployment notes](operations/deployment.md) describe the order, configuration and verification.
- Confirm account ownership, hosting plans, deployment settings and access for Vercel, Render, Supabase and Cloudflare. The GitHub health ping targets Render. A push alone does not verify the deployed web and game server revisions.

## What was tested and what remains

The 10 December Docker ledger accounts for 87 cases. It recorded 25 passes, 4 failures, 35 partial results, 7 blocked cases, 13 unrun cases, 2 deferred cases and 1 inapplicable case. A separate signup-response check failed. Both debate formats completed, including an eight-turn Open Exchange played in two mobile-sized browser sessions. The original tests simulated Gemini. The current harness simulates Ollama. A separate Cloudflare sample verified the real hosted model on 31 December. The short synthetic 100-player run was a burst observation, so it does not establish sustained capacity or live model performance. [QA report and evidence](../qa/results/20261210-local/REPORT.md)

See the [launch checklist](operations/launch-checklist.md) for the hosted pilot, age safeguards, draft Ofcom assessments and remaining work.

Before a buyer runs a pilot or opens the app publicly:

1. Retest signup in staging with the new age check. The database checks the declared birth date and issues a single-use token valid for five minutes. Signup sends that token to Auth. Verify the date stays out of the signup response, blocked handles stay private and cached verdicts recover ratings.
2. Verify that noncanonical debate IDs are rejected and that drafts over 100 words are skipped at timeout with an explanation to the players. Decide whether history will require a valid verdict and what players should see after interruption or permanent judging failure.
3. Compare staging with the 15 recorded migrations and a restorable schema backup. Restore in staging, verify database grants and Auth settings, and run two-account scenarios with both modes, reporting, blocking, account deletion and ranking. A single Socket.IO process is the tested baseline. On restart, committed messages survived in QA while the active room could not resume.
4. Confirm the support mailbox, moderation ownership, privacy notice covering Cloudflare Workers AI, retention and deletion processes. Assess access for 16- and 17-year-olds before making the product publicly available to them. See the [privacy and safety checklist](operations/release-privacy-safety.md).

## What to prepare for a sale

Confirm the scope in writing with the buyer so source delivery, operational access, intellectual property and any customer data are each accounted for. The repo can be demonstrated with synthetic accounts. Keep the older internal handoffs and service identifiers in the local archive.

| Item | What to confirm or hand over |
| --- | --- |
| Source and history | Name the exact branches, commit and release scope. Include the repository, documentation, source assets, lockfiles, migrations and QA evidence. Record open issues and which branch is the intended integration base. |
| Ownership and rights | Gather evidence of who owns the code, name, domain and visual assets. Identify contributions, third-party dependencies and their licences. This branch has no root project licence file. Agree the rights being transferred and the scope of any support separately. |
| Service accounts | Inventory GitHub, Supabase, Cloudflare Workers AI, frontend hosting, backend hosting, domain and DNS, support email, Resend and optional analytics. Record which are in use, who controls billing and what can be transferred or recreated. Share permissions through each provider, then rotate secrets in the target environment. |
| Cost and activity | Supply dated invoices, quotas and any verified analytics or revenue records separately. The repo establishes no commercial metrics. Main cost drivers are model hosting, database compute and storage, web and Socket.IO hosting, email, domain renewals and moderation. |
| Data and operations | Agree whether a demo environment or a controlled data transfer is in scope. Inventory data, backups and report access. Provide evidence of restore and deletion behaviours before promising them. Confirm hosting and safety responsibilities after handover. |

A practical acceptance demo uses two synthetic adult accounts with a clean starting rating. Run a ranked Structured debate and an unranked Open Exchange, verify both players see the same outcome, show that Open Exchange leaves ratings unchanged, then demonstrate a private invitation and a no-score safety closure. Reuse the [Docker stack](../qa/README.md) to avoid provider charges during the demo.
