# Imagine Debate

Imagine Debate is a web app for timed debates between two people. Supabase sends completed debates to Cloudflare Workers AI for scoring with OpenAI’s GPT-OSS 20B. Online judging runs while the developer’s PC is off. Start with the [buyer and maintainer handover](docs/HANDOVER.md) for the product, release state and transfer checklist. Use the [documentation index](docs/README.md) to find the feature and operating notes.

**Launch status on 31 December 2026** — Supabase and Cloudflare are connected. Render returned a healthy response and Vercel required sign-in for the public signup URL. Check the [launch checklist](docs/operations/launch-checklist.md) before inviting players. The [release record](docs/release-readiness.md) covers the migrations, versions and tests.

## Repository map

- [`frontend/`](frontend/) contains the Next.js app. See the [frontend README](frontend/README.md) and [local agent instructions](frontend/AGENTS.md) before editing the frontend.
- [`backend/`](backend/) runs the Socket.IO server for room admission, turns, timers, messages and forfeits.
- [`supabase/`](supabase/) holds incremental SQL migrations and Edge Function source for AI judging, reporting and account deletion.
- [`qa/`](qa/) contains a disposable Docker test environment and recorded results.

## Local development

Use Node.js 22 and npm, matching the Docker QA build. Run these commands from the directory containing this README:

```sh
npm ci
npm ci --prefix frontend
npm ci --prefix backend
```

Copy `frontend/.env.example` to `frontend/.env.local` and `backend/.env.example` to `backend/.env`. Set the browser and backend keys for the same development Supabase project. A compatible baseline schema is required. The [configuration and deployment guide](docs/operations/deployment.md) lists the settings and database prerequisites. For a self-contained environment that simulates Cloudflare Workers AI and email, use the [Docker QA setup](qa/README.md).

Run `npm run dev` to start the web app at `http://localhost:3000` and the Socket.IO server at `http://localhost:4000`. The backend exposes a health check at `/health`. When working with a hosted backend, set `NEXT_PUBLIC_SOCKET_URL` and configure the server's allowed frontend origin.

## Hosted and local judging

The hosted setup uses [Supabase Edge Function secrets and scheduled retries](docs/operations/deployment.md#hosted-judging). For local development, use a separate Supabase project without Cloudflare secrets or the hosted judging schedule. Running both workers against one queue can send a debate to either provider.

### Local judging

On a trusted machine with [Ollama](https://ollama.com/download), Deno 2 and enough memory for [gpt-oss-20b](https://developers.openai.com/cookbook/articles/gpt-oss/run-locally-ollama), start Ollama on its default loopback address. From this directory run

```sh
ollama pull gpt-oss:20b
npm run judge --prefix backend
```

The worker reads `backend/.env` and processes completed debates from that development project. Keep it running for continuous judging. With `-- --once` it processes at most one queued debate and exits. A stopped worker leaves new reviews queued. No OpenAI API key is required. Keep the service-role key and local Ollama port private.

## Routine checks

```sh
npm run lint --prefix frontend
npm run build --prefix frontend
npm run build --prefix backend
```

From `backend/`, run `node --test dist/debateFormat.test.js dist/moderation.test.js tests/socket.integration.test.mjs` after building. The integration test uses a simulated Supabase service and the frontend's installed Socket.IO client. For the December results and focused retests, see the [QA report](qa/results/20261210-local/REPORT.md).

From `imagine-debate/`, run `deno check --no-lock backend/judge-worker.ts supabase/functions/judge-debate/index.ts` and then `node --test backend/tests/edge-functions.integration.test.mjs backend/tests/judge-worker.integration.test.mjs backend/tests/release-migration-layout.test.mjs`. The local worker test uses a stand-in for Ollama when port 11434 is free.
