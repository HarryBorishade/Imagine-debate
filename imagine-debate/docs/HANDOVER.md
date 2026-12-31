# Imagine Debate buyer and maintainer handover

Imagine Debate is a two player web app for timed, written debates. One person creates a motion, shares a room code or invites a friend, and both players choose opposing sides. A private gpt-oss-20b worker scores completed debates and returns a winner or draw with feedback. Ranked Structured debates can change player ratings.

**Status on 10 December 2026:** The application is down according to the owner. The code and synthetic test evidence are on the development snapshot at `db91ed2`. The owner confirmed that pushing to GitHub does not directly publish the app. This is a source and prototype handover. Live services, usage, revenue and operating costs require separate evidence.

[Homepage screenshot](assets/homepage.png) · [Documentation index](README.md) · [Developer quick start](../README.md)

## The product

| Feature | What the snapshot does |
| --- | --- |
| Structured | Seven stages from opening to closing, up to 14 turns. FOR speaks first in each stage. The host can choose ranked or unranked. |
| Open Exchange | Eight turns across openings, two exchanges and closings. Always unranked. Questions and replies use ordinary argument text. |
| Live rooms | Two signed-in players pick sides and ready up. Turns can last 30, 60, 120, 180 or 300 seconds. Each submitted argument has a 100-word limit. Same-process reconnect is supported. |
| Results | The local judge scores logic, evidence, rebuttal, clarity and conduct, each out of 20. The app validates category scores and computes totals. A normal verdict requires an argument from each side. Ranked results and forfeits can affect ratings. |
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
| Judging | The [private worker](../backend/judge-worker.ts) reads queued debates and runs gpt-oss-20b over loopback using Ollama. Close or uncertain results trigger a second review. [`judge-debate`](../supabase/functions/judge-debate/) checks participant access and handles retries. Verdict and feedback are stored on the debate row. The database applies eligible rating changes. |
| Reporting and account deletion | [`submit-report`](../supabase/functions/submit-report/) saves participant reports and can notify staff through Resend. [`delete-account`](../supabase/functions/delete-account/) resolves the signed-in caller and requests Auth deletion. Verify actual data cascades and retention before a live transfer. |
| QA | [`qa/`](../qa/) builds an isolated Docker stack for synthetic accounts. It runs local Postgres, GoTrue, PostgREST, the app and a test adapter for the Edge handlers with simulated Ollama and Resend responses. |

The normal flow is signup or sign-in, then room creation or joining, then a Socket.IO debate. The backend records completion and requests judging. The worker processes the topic and arguments locally and stores the verdict in Supabase, where participants can read it. Support and moderation workflows can also involve account identifiers and report content, so inspect those data flows before handing over a live project.

## Source and deployment status

- The linked Supabase project has the 16+ signup check, participant-only records, private invitations and reporting safeguards. Fresh scoring requires a running local worker. See the [verified database and function versions](release-readiness.md).
- `codex/december-development-snapshot` holds the December features and QA evidence. GitHub `master` was at `63d848a` at the time of the snapshot push. The merged default branch preserves those password recovery and migration changes alongside the December snapshot.
- Review the merged migration list against the target database before applying any SQL. The repository migrations build on prior tables. The Docker database is a synthetic test schema.
- The application has four deployment steps to coordinate on a reviewed staging branch. These are the database, Supabase Edge Functions, Socket.IO server and web frontend. The [deployment notes](operations/deployment.md) describe the order, configuration and verification.
- The repository has references to Vercel for the frontend and Render for the backend, including a historical GitHub health ping. Actual account ownership, hosting plans, deployment settings and access need confirmation from the owner.

## What was tested and what remains

The 10 December Docker ledger accounts for 87 cases. It recorded 25 passes, 4 failures, 35 partial results, 7 blocked cases, 13 unrun cases, 2 deferred cases and 1 inapplicable case. A separate signup-response check failed. Both debate formats completed, including an eight-turn Open Exchange played in two mobile-sized browser sessions. Tests used simulated Gemini responses. The short synthetic 100-player run was a burst observation, so it does not establish sustained capacity or live model performance. [QA report and evidence](../qa/results/20261210-local/REPORT.md)

See the [launch checklist](operations/launch-checklist.md) for the age and AI provider decision, the draft Ofcom assessments and open work.

Before a buyer runs a pilot or opens the app publicly:

1. Retest signup in staging with the new age check. The database checks the declared birth date and issues a single-use token valid for five minutes. Signup sends that token to Auth. Verify the date stays out of the signup response, blocked handles stay private and cached verdicts recover ratings.
2. Verify that noncanonical debate IDs are rejected and that drafts over 100 words are skipped at timeout with an explanation to the players. Decide whether history will require a valid verdict and what players should see after interruption or permanent judging failure.
3. Reconcile the branches against a reviewable schema backup. Restore in staging, verify database grants and Auth settings, and run two-account scenarios with both modes, reporting, blocking, account deletion and ranking. A single worker is the tested baseline. On restart, committed messages survived in QA while the active room could not resume.
4. Confirm the support mailbox, moderation ownership, effective privacy notice, retention and deletion processes. Assess access for 16- and 17-year-olds before making the product publicly available to them. See the [privacy and safety checklist](operations/release-privacy-safety.md).

## What to prepare for a sale

Confirm the scope in writing with the buyer so source delivery, operational access, intellectual property and any customer data are each accounted for. The repo can be demonstrated with synthetic accounts. Keep the older internal handoffs and service identifiers in the local archive.

| Item | What to confirm or hand over |
| --- | --- |
| Source and history | Name the exact branches, commit and release scope. Include the repository, documentation, source assets, lockfiles, migrations and QA evidence. Record open issues and which branch is the intended integration base. |
| Ownership and rights | Gather evidence of who owns the code, name, domain and visual assets. Identify contributions, third-party dependencies and their licences. This branch has no root project licence file. Agree the rights being transferred and the scope of any support separately. |
| Service accounts | Inventory GitHub, Supabase, the model host, frontend hosting, backend hosting, domain and DNS, support email, Resend and optional analytics. Record which are in use, who controls billing and what can be transferred or recreated. Share permissions through each provider, then rotate secrets in the target environment. |
| Cost and activity | Supply dated invoices, quotas and any verified analytics or revenue records separately. The repo establishes no commercial metrics. Main cost drivers are model hosting, database compute and storage, web and Socket.IO hosting, email, domain renewals and moderation. |
| Data and operations | Agree whether a demo environment or a controlled data transfer is in scope. Inventory data, backups and report access. Provide evidence of restore and deletion behaviours before promising them. Confirm hosting and safety responsibilities after handover. |

A practical acceptance demo uses two synthetic adult accounts with a clean starting rating. Run a ranked Structured debate and an unranked Open Exchange, verify both players see the same outcome, show that Open Exchange leaves ratings unchanged, then demonstrate a private invitation and a no-score safety closure. Reuse the [Docker stack](../qa/README.md) to avoid provider charges during the demo.
