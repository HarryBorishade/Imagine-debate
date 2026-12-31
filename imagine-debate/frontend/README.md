# Imagine Debate frontend

This is the Next.js frontend for Imagine Debate. Start with the [developer quick start](../README.md) or the [documentation index](../docs/README.md). Read [AGENTS.md](AGENTS.md) before changing frontend code. It points to the installed Next.js documentation for version-specific behaviour.

From this directory use `npm run dev`, `npm run lint`, or `npm run build`. The app uses Supabase Auth and database reads, and a separate Socket.IO server for live debate events. Configure the public Supabase variables in `.env.example` and set `NEXT_PUBLIC_SOCKET_URL` when the deployed backend is at a different origin. Keep service-role credentials on the backend and in Supabase. Store the Workers AI token in Supabase Edge Function Secrets. See the [deployment guide](../docs/operations/deployment.md#hosted-judging).
