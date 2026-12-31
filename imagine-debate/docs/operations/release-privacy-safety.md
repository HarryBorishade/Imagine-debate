# Release: privacy and safety work

The December development snapshot sets the minimum playing age at 16. Confirm the operator's support mailbox, actual data handling and release requirements before using the privacy notice for a public service. The [10 December QA report](../../qa/results/20261210-local/REPORT.md) records open issues with birth date exposure, handle privacy and rating recovery. The [31 December release record](../release-readiness.md) describes the fixes and tests. Review the remaining safeguards before opening the service to 16- and 17-year-olds.

Use the [launch checklist](launch-checklist.md) to track outstanding decisions and implementation, including hosted judging and age safeguards. See the [assessment](online-safety-assessment.md) and [moderation runbook](moderation-runbook.md) for the operator's review.

## Cloudflare Workers AI

The hosted judge sends the motion and arguments to Cloudflare for scoring. Prompts use FOR and AGAINST as labels. Free text can include identifying details. Close or uncertain debates can be sent twice. The application saves scores and feedback in Supabase.

The [privacy page](../../frontend/app/privacy/page.tsx) describes a computer running an open-weight model and its provider list omits Cloudflare. Update the notice before inviting players. Verify the provider terms, transfer safeguards and retention settings for the actual deployment. Cloudflare describes limited exceptions to its standard inference retention policy and can keep operational metadata. Review Supabase data and logs separately. [Workers AI data handling](https://developers.cloudflare.com/workers-ai/platform/data-usage/)

## Implemented locally

- Privacy and cookie pages include reports, AI judging, analytics consent and the reporting notification provider; unverified 30-day deletion, full deletion and absolute security claims have been removed. A community-rules page is linked from signup, footer and sitemap.
- Debate messages submitted normally and timed-out drafts use the same server-side English word-list filter. A filtered timed-out draft is not sent and the room is told why. This filter can miss harmful language, flag harmless speech and be bypassed through unmoderated surfaces. It is not contextual moderation.
- The report function now saves reports even if email is unconfigured or notification fails; configure `REPORT_RECIPIENT`, `REPORT_FROM_EMAIL` and the email-provider secret securely before relying on notifications; review actual configuration and verify the report can be received. Email failure after saving leaves a report without a notification, so staff must also monitor the reports table. Account deletion invokes an Edge Function, but actual cascades, retained reports, transcripts, backups and third-party deletion are unverified.

## Before launch: owner and professional review

1. Confirm operator's legal name and contact details for the privacy notice, all actual hosting providers, data flows, international transfers and legal bases. Identify processors including debate hosting, Supabase, Cloudflare Workers AI, analytics and report email. Assess contracts, data handling and transfer safeguards. Complete the policy with accurate retention periods and deletion processes for accounts, debates, reports, logs and backups. Confirm whether automated deletion exists; the 30-day dashboard filter is not a deletion guarantee. Review rights, complaint channels and age-specific notices with an adviser. Do not treat existing generic wording as a completed notice.
2. Assess access and safeguards for 16- and 17-year-olds. The database checks a self-reported date of birth at signup or when an existing player confirms eligibility. Assess whether additional age assurance is needed for launch.
3. Plan moderation operations: who reviews reports, how to prioritise imminent harm, when and how abusive content/accounts are removed or restricted, evidence retention, appeal/contact handling and staffing. Verify reporting works end to end and the support address is monitored. Verify blocks in staging, including the no-score outcome for interrupted debates. Apple requires UGC apps to provide objectionable content filtering, reporting, blocking and contact information; Google Play also requires robust UGC moderation and in-app reporting/blocking as applicable. Verify current policies for the actual app and jurisdictions.
4. Review filter coverage, including names, handles, topics and descriptions checked by the participant safety migration. Review direct message write grants and all permissive RLS policies in the live project. Do not rely on client-side checks. Assess obfuscation, languages, threats and harassment beyond a word list, false positives and review workflow. The server now serializes submissions within one process and retries a timed-out turn after a failed save; test multi-instance concurrency, restarts and persistent state before relying on moderation for enforcement.
5. Add reviewed terms of use or EULA and an acceptance mechanism appropriate to the business and target users. The community rules are behavioural guidance and signup links to them; this is not a recorded terms acceptance. Do not claim consent to the privacy policy or optional cookies merely because someone signs up.
6. Deploy the missing `delete-account` function to staging and test account deletion through the actual app and live Supabase flows; verify downstream data and backup handling. Check Apple account deletion, privacy policy, data disclosure, age rating and app review requirements, plus Google Play data safety and deletion requirements if targeting Android. Confirm actual store account and app packaging; this repository is a web app, not a submitted native app.
7. Conduct required UK Online Safety Act applicability and risk assessments for user-to-user content; ask an appropriate adviser to assess scope and duties. Implement appropriate reporting, complaints and moderation processes for the chosen market. No document or filter can guarantee immunity from legal claims.

Primary references, checked 20 November 2026:
- Apple App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/ (especially 1.2 user-generated content, privacy and account deletion).
- Google Play user-generated content policy: https://support.google.com/googleplay/android-developer/answer/9876937
- ICO right to be informed: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/right-to-be-informed/
- ICO children's code: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/
- Ofcom Online Safety Act: https://www.ofcom.org.uk/online-safety/

## Players aged 16 and 17

The signup and existing-account flow checks the date a player supplies. Further review should cover age assurance, abuse reporting, adult contact with younger players, and whether users understand who can reach them through code rooms and friend invitations. Validate the age boundary, privacy settings, block controls and rating outcomes against the staging database before release.

Public discovery defaults to off. A friend invitation reserves a room for its recipient. A standard code room can be joined by another eligible account with its code, subject to blocks and capacity. Per-account limits reduce guessing and repeated requests. Multiple-account abuse still needs monitoring.

Support staffing, a monitored mailbox, retention and deletion checks, and professional review remain open. School access and an under-16 offering are outside this release.
