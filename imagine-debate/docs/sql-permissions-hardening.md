# Cleanup and debate-creation permission hardening

Current release instructions and migration/test status are in [release readiness](release-readiness.md). The linked Supabase history includes all five November release migrations and the December participant privacy changes.

`20261121145724_restrict_debate_cleanup_execute.sql` retains the supplied cleanup permissions SQL. The scheduler check `20261121151618_verify_cleanup_scheduler_access.sql` ran on the linked project. It verifies the execution rights of active pg_cron callers. The December hardening migration restricts these routines to the owner, which runs both scheduled jobs.

`20261121145848_restrict_debate_room_insert.sql` retains the supplied allowlist for the November creation payload: `id`, `topic`, `description`, `time_per_turn`, `created_by`, `status`, `ranked` and `format_version`. It also checks effective browser write permissions and trusted service UPDATE/DELETE. The recorded mode migration precedes it. Do not reintroduce either superseded draft version as a new pending migration.

Run `backend/tests/run-hardening-postgres.ps1` in a new network-isolated Docker container using the locally available image specified in the script. The suite uses synthetic roles, data, policies and cleanup routines, replays the supplied migration records, checks real effective grants and result transactions, exercises accelerated pg_cron jobs, and runs the social regressions. It does not establish production cleanup behavior or a complete baseline for an empty Supabase project.

The November fixture tests the original browser INSERT allowlist. The current application creates rooms through `create_debate_room`. The linked project rejects direct browser writes to debates, messages and reports. The Socket.IO and reporting services retain their required privileges.

The later participant-safety migration revokes the temporary column-level INSERT grants and requires the room-creation RPC. Test both direct-access denial and authorised room creation after applying the complete release set.

## Judging permissions

The December judging migrations add a scheduler and a restricted verification view. The linked project denied anonymous and authenticated reads of `public.judge_scheduler_key`. The managed `pg_net` tables retained their default grants despite the initial revokes. The follow-up migration keeps the long-lived signing secret in Vault and sends a short-lived signature bound to a single debate. Verify the view grants, job destination and signature validation after a restore. See [hosted judging](operations/deployment.md#hosted-judging).
